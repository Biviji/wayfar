import { describe, expect, it } from "vitest";
import type { TripDocument } from "../api/documents";
import { checkFile, fileSize, groupDocuments } from "./documents";

const doc = (over: Partial<TripDocument>): TripDocument =>
  ({
    id: "d",
    category: "other",
    file_type: "pdf",
    title: "Doc",
    subtitle: null,
    filename: "doc.pdf",
    size: 1000,
    created_at: "",
    url: "",
    ...over,
  }) as TripDocument;

describe("documents", () => {
  it("group by category in page order, empty groups hidden, search by title or subtitle", () => {
    const docs = [
      doc({ id: "1", category: "flights", title: "MH 88 · KUL → NRT" }),
      doc({
        id: "2",
        category: "identity",
        title: "Passport – Viktoria",
        subtitle: "Expires 2030",
      }),
      doc({ id: "3", category: "flights", title: "MH 53 · KIX → KUL" }),
    ];
    expect(groupDocuments(docs, "").map((g) => [g.id, g.docs.length])).toEqual([
      ["identity", 1],
      ["flights", 2],
    ]);
    expect(groupDocuments(docs, "expires").map((g) => g.id)).toEqual(["identity"]);
    expect(groupDocuments(docs, "kix")[0].docs.map((d) => d.id)).toEqual(["3"]);
    expect(groupDocuments(docs, "zzz")).toEqual([]);
  });

  it("check files before uploading", () => {
    expect(checkFile(new File(["x"], "a.pdf", { type: "application/pdf" }))).toBeNull();
    expect(checkFile(new File(["x"], "a.docx"))).toMatch(/PDF, JPG or PNG/);
    const big = new File([new Uint8Array(21 * 1024 * 1024)], "big.pdf");
    expect(checkFile(big)).toMatch(/20 MB/);
    expect(fileSize(2.4 * 1024 * 1024)).toBe("2.4 MB");
    expect(fileSize(300)).toBe("1 KB");
  });
});
