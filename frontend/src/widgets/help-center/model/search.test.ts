import { describe, expect, it } from "vitest";
import { HELP_ARTICLES, HELP_TOPICS, type HelpArticle } from "./articles";
import { parseTopic, searchArticles } from "./search";

const a = (
  id: string,
  topic: HelpArticle["topic"],
  question: string,
  body: string,
  keywords?: string[],
) => ({ id, topic, question, body: [body], keywords }) satisfies HelpArticle;

const sample = [
  a("one", "visas", "How accurate are results?", "We check official sources."),
  a("two", "account", "Delete my account", "Settings removes everything.", ["erase"]),
  a("three", "account", "Forgot password", "We send a link to reset your account."),
];

describe("help search", () => {
  it("returns everything for an empty query, or one topic", () => {
    expect(searchArticles(sample, "  ")).toHaveLength(3);
    expect(searchArticles(sample, "", "account").map((x) => x.id)).toEqual(["two", "three"]);
  });

  it("needs every word, ignoring case and punctuation, and reads keywords", () => {
    expect(searchArticles(sample, "OFFICIAL sources!").map((x) => x.id)).toEqual(["one"]);
    expect(searchArticles(sample, "erase").map((x) => x.id)).toEqual(["two"]);
    expect(searchArticles(sample, "official erase")).toEqual([]);
  });

  it("puts matches in the question first", () => {
    expect(searchArticles(sample, "account").map((x) => x.id)).toEqual(["two", "three"]);
    expect(searchArticles(sample, "reset").map((x) => x.id)).toEqual(["three"]);
  });

  it("only accepts real topics from the URL", () => {
    const ids = HELP_TOPICS.map((t) => t.id);
    expect(parseTopic("visas", ids)).toBe("visas");
    expect(parseTopic("<x>", ids)).toBeNull();
    expect(parseTopic(null, ids)).toBeNull();
  });

  it("has unique anchors and an article in every topic", () => {
    const ids = HELP_ARTICLES.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of HELP_TOPICS) expect(HELP_ARTICLES.some((x) => x.topic === t.id)).toBe(true);
  });
});
