import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccountScope } from "./accountScope";
import { meKey, type User } from "./auth";

const user = (id: string, name: string) =>
  ({ id, name, email: `${id}@example.com`, email_verified: true, onboarding: "done" }) as User;

function setup() {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <AccountScope />
    </QueryClientProvider>,
  );
  return qc;
}

describe("AccountScope", () => {
  it("keeps the cache while the same account stays logged in", () => {
    const qc = setup();
    act(() => qc.setQueryData(meKey, user("a", "Ann")));
    qc.setQueryData(["profile", "travel"], { citizenships: ["RU"] });
    act(() => qc.setQueryData(meKey, user("a", "Ann (renamed)")));
    expect(qc.getQueryData(["profile", "travel"])).toEqual({ citizenships: ["RU"] });
  });

  it("drops the previous account's data when someone else logs in", () => {
    const qc = setup();
    act(() => qc.setQueryData(meKey, user("a", "Ann")));
    qc.setQueryData(["profile", "travel"], { citizenships: ["RU"] });
    qc.setQueryData(["people", "me"], { username: "ann" });

    act(() => qc.setQueryData(meKey, user("b", "Ben")));
    expect(qc.getQueryData(["profile", "travel"])).toBeUndefined();
    expect(qc.getQueryData(["people", "me"])).toBeUndefined();
    expect(qc.getQueryData<User>(meKey)?.id).toBe("b");
  });

  it("drops it on log out too, and again for the next login", () => {
    const qc = setup();
    act(() => qc.setQueryData(meKey, user("a", "Ann")));
    qc.setQueryData(["people", "me"], { username: "ann" });
    act(() => qc.setQueryData(meKey, null));
    expect(qc.getQueryData(["people", "me"])).toBeUndefined();

    qc.setQueryData(["visa", "check", "RU", "TR", null], { ok: true }); // seen as a guest
    act(() => qc.setQueryData(meKey, user("b", "Ben")));
    expect(qc.getQueryData(["visa", "check", "RU", "TR", null])).toBeUndefined();
  });
});
