import type { HelpArticle, HelpTopicId } from "./articles";

const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Articles in `topic` (or all) whose question, answer or keywords contain every word of
 * `query`. Matches in the question come first.
 */
export function searchArticles(
  articles: HelpArticle[],
  query: string,
  topic: HelpTopicId | null = null,
): HelpArticle[] {
  const inTopic = topic ? articles.filter((a) => a.topic === topic) : articles;
  const words = normalise(query).split(" ").filter(Boolean);
  if (words.length === 0) return inTopic;

  return inTopic
    .map((a, index) => {
      const question = normalise(a.question);
      const all = normalise([a.question, ...a.body, ...(a.keywords ?? [])].join(" "));
      if (!words.every((w) => all.includes(w))) return null;
      const score = words.filter((w) => question.includes(w)).length;
      return { a, score, index };
    })
    .filter((x): x is { a: HelpArticle; score: number; index: number } => x !== null)
    .sort((x, y) => y.score - x.score || x.index - y.index)
    .map((x) => x.a);
}

/** `?topic=` from the URL, if it names a real topic. */
export function parseTopic(value: string | null, ids: readonly string[]): HelpTopicId | null {
  return value && ids.includes(value) ? (value as HelpTopicId) : null;
}
