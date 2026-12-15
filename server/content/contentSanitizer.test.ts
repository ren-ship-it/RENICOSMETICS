import { describe, expect, it } from "vitest";
import { contentContainsUnsafeMarkup, plainText, sanitizeContentHtml } from "./contentSanitizer";
import { isReservedContentSettingKey, isReservedContentSlug } from "./workspaceRouter";

describe("content workspace sanitization", () => {
  it("retains supported editorial structure while removing executable and private markup", () => {
    const html = '<h2 onclick="alert(1)">A heading</h2><p>Considered <strong>copy</strong>.</p><script>steal()</script><img src="https://example.test/original.jpg" onerror="alert(1)"><img src="/manus-storage/content-public/campaign.webp" alt="Campaign"><a href="javascript:alert(1)">unsafe</a><a href="/shop" target="_blank">shop</a>';
    const safe = sanitizeContentHtml(html);
    expect(safe).toContain("<h2>A heading</h2>");
    expect(safe).toContain("<strong>copy</strong>");
    expect(safe).toContain('<img src="/manus-storage/content-public/campaign.webp" alt="Campaign">');
    expect(safe).toContain("<a>unsafe</a>");
    expect(safe).toContain('<a href="/shop" rel="noopener noreferrer">shop</a>');
    expect(safe).not.toMatch(/script|onclick|onerror|example\.test|javascript:/i);
  });

  it("identifies reserved document and settings namespaces before generic paths can expose them", () => {
    expect(isReservedContentSlug("cw_home_global")).toBe(true);
    expect(isReservedContentSlug("cwr_product_neurovectrix-core_2")).toBe(true);
    expect(isReservedContentSlug("returns")).toBe(false);
    expect(isReservedContentSettingKey("cw_home_global")).toBe(true);
    expect(isReservedContentSettingKey("private-evidence/original.png")).toBe(true);
    expect(isReservedContentSettingKey("footer_tagline")).toBe(false);
  });

  it("produces bounded plain text for internal labels", () => {
    expect(plainText("<p>  Clear <strong>formula</strong> information </p>", 18)).toBe("Clear formula info");
    expect(contentContainsUnsafeMarkup("<p>safe</p>")).toBe(false);
    expect(contentContainsUnsafeMarkup("<iframe src='https://bad.test'></iframe>")).toBe(true);
  });
});
