import { DEFAULT_DELIVERY_CONFIGURATION } from "@shared/deliveryConfiguration";
import { trpc } from "@/lib/trpc";

export default function AnnouncementBar() {
  const { data: settings } = trpc.siteSettings.getAll.useQuery();
  const { data: delivery } = trpc.deliveryConfiguration.publicConfig.useQuery(undefined, { staleTime: 60_000, retry: 1 });
  const threshold = (delivery?.shipping.freeDomesticThresholdCents ?? DEFAULT_DELIVERY_CONFIGURATION.shipping.freeDomesticThresholdCents) / 100;
  const freeShippingMessage = `Free Australian shipping on orders of $${threshold.toFixed(0)} AUD or more`;
  const announcementText = settings?.announcement_bar_text && !/free.*shipping|shipping.*free/i.test(settings.announcement_bar_text)
    ? settings.announcement_bar_text
    : freeShippingMessage;

  return (
    <div className="atelier-ribbon" role="status">
      <span>Australian owned</span>
      <span aria-hidden="true">·</span>
      <span>{announcementText}</span>
    </div>
  );
}
