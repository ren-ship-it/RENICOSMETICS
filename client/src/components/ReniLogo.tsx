import { ASSETS } from "@/data/assets";

/**
 * Official Reni Cosmetics transparent wordmark for customer-facing surfaces.
 *
 * The underlying assets are cropped to their visible alpha bounds before upload,
 * so this component can use normal intrinsic sizing without stretching, clipping
 * or compensating for a transparent square canvas.
 */
interface ReniLogoProps {
  /** Dark wordmark on porcelain/light surfaces, light wordmark on graphite/dark surfaces. */
  variant?: "dark" | "light";
  /** Rendered height in CSS pixels. The image always preserves its native aspect ratio. */
  height?: number;
  className?: string;
  /** Legacy API compatibility. Colour is defined by the selected official asset. */
  color?: string;
}

export default function ReniLogo({
  variant = "dark",
  height = 30,
  className = "",
}: ReniLogoProps) {
  const src = variant === "light" ? ASSETS.logoCustomerCream : ASSETS.logoCustomerDark;

  return (
    <span className={`reni-logo inline-flex items-center select-none ${className}`.trim()}>
      <img
        src={src}
        alt="Reni Cosmetics"
        height={height}
        style={{
          display: "block",
          width: "auto",
          height: `${height}px`,
          maxWidth: "100%",
        }}
        draggable={false}
      />
    </span>
  );
}
