import { describe, expect, it } from "vitest";
import { ARTICLES, estimateJournalReadTime } from "../client/src/data/journal";

describe("Journal fallback reading time", () => {
  it("derives every seeded article time from its rendered body", () => {
    for (const article of ARTICLES) {
      expect(article.readTime).toBe(estimateJournalReadTime(article.body));
    }
  });

  it("does not inflate a short rendered article with non-rendered metadata", () => {
    const shortBody = ["A short article has a short rendered body."];
    expect(estimateJournalReadTime(shortBody)).toBe("1 min read");
  });
});
