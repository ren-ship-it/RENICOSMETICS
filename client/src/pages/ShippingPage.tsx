import {DEFAULT_SHIPPING_POLICY} from '@shared/shippingPolicy';
import {DEFAULT_DELIVERY_SUPPORT_POLICY, expressDeliveryCustomerCopy} from '@shared/deliveryConfiguration';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import {Link} from 'wouter';
import {trpc} from '@/lib/trpc';
import {useSEO} from '@/hooks/useSEO';
import PolicyContentOverride from '@/components/PolicyContentOverride';
export default function ShippingPage(){
 useSEO({title:'Shipping & delivery',description:'Australian and international delivery information for Reni Cosmetics.',url:'/shipping'});
 const policy=trpc.shipping.policy.useQuery();
 const delivery=trpc.deliveryConfiguration.publicConfig.useQuery();
 const current=policy.data??DEFAULT_SHIPPING_POLICY;
 const support=delivery.data?.support??DEFAULT_DELIVERY_SUPPORT_POLICY;
 const threshold=(policy.data?.freeDomesticThresholdCents??25000)/100;
 const fee=(c:number|null|undefined)=>c==null?'Confirmed at checkout':`A$${(c/100).toFixed(2)}`;
 return <><Navbar/><main id="main-content" tabIndex={-1}><PolicyContentOverride resourceKey="shipping" fallback={<div className="max-w-3xl mx-auto px-6 py-28 text-[#2D2C2C] atelier-information-page"><p className="atelier-label">Shipping and returns</p><h1 className="font-display text-4xl mb-8">Shipping & delivery</h1>
 <h2 className="text-xl mb-3">Australia</h2><p className="mb-4">Free standard shipping {current.thresholdInclusive?'from':'on orders over'} A${threshold.toFixed(2)} in merchandise after bundle discounts, before gift cards or store credit.</p><p className="mb-8">Australian orders below the free-shipping threshold (including GST): {fee(current.domesticFeeCents)}.</p>
 <p className="mb-4">Orders are dispatched within {support.dispatchBusinessDays} business day{support.dispatchBusinessDays === 1 ? '' : 's'} from postcode {support.dispatchPostcode}. {support.domesticTransitEstimate} Transit estimates are not guarantees.</p><p className="mb-8">{expressDeliveryCustomerCopy(support.expressStatus)}</p>
 <h2 className="text-xl mb-3">International delivery</h2><p className="mb-4">We offer international shipping to available destinations. Select your country at checkout to confirm availability and the shipping fee before payment.</p><p className="mb-4">International shipping: {fee(current.internationalFeeCents)}. The Australian free-shipping offer does not apply internationally.</p><p className="mb-8">{support.internationalTransitEstimate} Import duties, taxes and clearance charges may apply at the destination. Delivery estimates are not guarantees and customs or carrier delays may occur.</p>
 <h2 className="text-xl mb-3">Delivery questions</h2><p className="mb-8">If no shipping rate is available, checkout will not take payment. Contact us at {support.supportEmail}; the team replies within {support.supportResponseBusinessDays} business day{support.supportResponseBusinessDays === 1 ? '' : 's'} ({support.supportBusinessDaysLabel}). We will send order and dispatch updates using the email address on your order.</p>
 <p><Link href="/contact" className="underline mr-6">Contact us</Link><Link href="/returns-policy" className="underline">Returns & refunds</Link></p></div>} /></main><Footer/></>;
}
