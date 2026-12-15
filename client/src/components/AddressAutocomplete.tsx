/// <reference types="google.maps" />
import { useState, useEffect, useRef, useCallback } from "react";

const API_KEY = import.meta.env.VITE_FRONTEND_FORGE_API_KEY;
const FORGE_BASE_URL =
  import.meta.env.VITE_FRONTEND_FORGE_API_URL ||
  "https://forge.butterfly-effect.dev";
const MAPS_PROXY_URL = `${FORGE_BASE_URL}/v1/maps/proxy`;

declare global {
  interface Window {
    google?: typeof google;
    _mapsLoading?: Promise<void>;
  }
}

/** Load the Google Maps JS SDK once (idempotent). */
function loadMapsScript(): Promise<void> {
  if (window.google?.maps?.places) return Promise.resolve();
  if (window._mapsLoading) return window._mapsLoading;

  window._mapsLoading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${MAPS_PROXY_URL}/maps/api/js?key=${API_KEY}&v=weekly&libraries=places`;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google Maps"));
    document.head.appendChild(script);
  });

  return window._mapsLoading;
}

export interface AddressParts {
  address: string;
  suburb: string;
  state: string;
  postcode: string;
}

interface Props {
  value: string;
  onChange: (raw: string) => void;
  onSelect: (parts: AddressParts) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  required?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

/**
 * Street address input with Google Places Autocomplete.
 * Restricted to Australian addresses (componentRestrictions: country AU).
 * When the user selects a suggestion, `onSelect` fires with parsed
 * { address, suburb, state, postcode } components.
 * Falls back gracefully to a plain text input if Maps fails to load.
 */
export default function AddressAutocomplete({
  value,
  onChange,
  onSelect,
  onBlur,
  placeholder = "Start typing your address…",
  className,
  style,
  required,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState(false);

  const initAutocomplete = useCallback(() => {
    if (!inputRef.current || autocompleteRef.current) return;

    const ac = new window.google!.maps.places.Autocomplete(inputRef.current, {
      types: ["address"],
      componentRestrictions: { country: "AU" },
      fields: ["address_components", "formatted_address"],
    });

    ac.addListener("place_changed", () => {
      const place = ac.getPlace();
      if (!place.address_components) return;

      let streetNumber = "";
      let route = "";
      let suburb = "";
      let state = "";
      let postcode = "";

      for (const comp of place.address_components) {
        const types = comp.types;
        if (types.includes("street_number")) streetNumber = comp.long_name;
        else if (types.includes("route")) route = comp.long_name;
        else if (types.includes("locality")) suburb = comp.long_name;
        else if (types.includes("administrative_area_level_1")) state = comp.short_name;
        else if (types.includes("postal_code")) postcode = comp.long_name;
      }

      const address = [streetNumber, route].filter(Boolean).join(" ");
      onChange(address);
      onSelect({ address, suburb, state, postcode });
    });

    autocompleteRef.current = ac;
  }, [onChange, onSelect]);

  useEffect(() => {
    loadMapsScript()
      .then(() => {
        setMapsReady(true);
      })
      .catch(() => {
        setMapsError(true);
      });
  }, []);

  useEffect(() => {
    if (mapsReady) {
      initAutocomplete();
    }
  }, [mapsReady, initAutocomplete]);

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={mapsError ? "Street address" : placeholder}
        className={className}
        style={style}
        required={required}
        onBlur={onBlur}
        autoComplete="street-address"
        aria-label="Street address"
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
      />
      {mapsReady && !mapsError && (
        <span
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] tracking-widest uppercase"
          style={{ color: "rgba(107,122,62,0.6)", pointerEvents: "none" }}
        >
          Autocomplete
        </span>
      )}
    </div>
  );
}
