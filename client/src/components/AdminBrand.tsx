type AdminBrandVariant = "light" | "dark";

type AdminBrandProps = {
  /** Use the cream wordmark on the dark workspace shell, dark wordmark on light access screens. */
  variant?: AdminBrandVariant;
};

export default function AdminBrand({ variant = "dark" }: AdminBrandProps) {
  return (
    <div className="admin-brand" data-brand-variant={variant} data-brand-source="approved-customer-wordmark">
      <span
        className={`atelier-wordmark ${variant === "light" ? "atelier-wordmark-light" : ""}`}
        aria-label="Reni Cosmetics"
        data-brand-variant={variant}
        data-brand-source="approved-customer-wordmark"
      >
        RENI<small>COSMETICS</small>
      </span>
    </div>
  );
}
