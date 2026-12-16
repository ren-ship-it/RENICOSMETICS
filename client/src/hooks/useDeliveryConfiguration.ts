import { trpc } from "@/lib/trpc";
import { DEFAULT_DELIVERY_CONFIGURATION } from "@shared/deliveryConfiguration";

/** Public, server-owned delivery rules used by storefront messaging. Checkout revalidates every quote. */
export function useDeliveryConfiguration() {
  const query = trpc.deliveryConfiguration.publicConfig.useQuery(undefined, {
    staleTime: 60_000,
    retry: 1,
  });
  return {
    ...query,
    configuration: query.data ?? {
      shipping: DEFAULT_DELIVERY_CONFIGURATION.shipping,
      support: DEFAULT_DELIVERY_CONFIGURATION.support,
      gift: DEFAULT_DELIVERY_CONFIGURATION.gift,
      parcelLimit: {
        maxItems: DEFAULT_DELIVERY_CONFIGURATION.packaging.capacityMaxItems,
        overCapacity: DEFAULT_DELIVERY_CONFIGURATION.packaging.overCapacityHandling,
      },
    },
  };
}
