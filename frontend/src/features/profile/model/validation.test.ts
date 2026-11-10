import { describe, expect, it } from "vitest";
import {
  PROFILE_MESSAGES as M,
  toApi,
  travelProfileSchema,
  type TravelProfileValues,
} from "./validation";

const TODAY = "2026-11-10";
const schema = travelProfileSchema(TODAY);

const valid: TravelProfileValues = {
  citizenships: [{ code: "RU" }],
  passportExpiry: "2030-08-15",
  dateOfBirth: "2003-06-04",
  residence: "MY",
  homeAirport: "Kuala Lumpur (KUL)",
  currency: "MYR",
};

function errors(values: TravelProfileValues) {
  const r = schema.safeParse(values);
  return Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));
}

describe("travelProfileSchema", () => {
  it("accepts a complete profile and a minimal one", () => {
    expect(schema.safeParse(valid).success).toBe(true);
    expect(
      schema.safeParse({ ...valid, dateOfBirth: "", residence: "", homeAirport: "", currency: "" })
        .success,
    ).toBe(true);
  });

  it.each([
    [{ citizenships: [{ code: "" }] }, "citizenships.0.code", M.citizenshipFirst],
    [{ citizenships: [{ code: "RU" }, { code: "" }] }, "citizenships.1.code", M.citizenshipExtra],
    [
      { citizenships: [{ code: "RU" }, { code: "RU" }] },
      "citizenships.1.code",
      M.citizenshipDuplicate,
    ],
    [{ passportExpiry: "" }, "passportExpiry", M.expiryRequired],
    [{ passportExpiry: TODAY }, "passportExpiry", M.expiryPast],
    [{ passportExpiry: "2020-01-01" }, "passportExpiry", M.expiryPast],
    [{ passportExpiry: "2042-01-01" }, "passportExpiry", M.expiryTooFar],
    [{ dateOfBirth: "2026-11-11" }, "dateOfBirth", M.dobFuture],
    [{ dateOfBirth: TODAY }, "dateOfBirth", M.dobFuture],
    [{ dateOfBirth: "1850-01-01" }, "dateOfBirth", M.dobYear],
    [{ homeAirport: "x".repeat(61) }, "homeAirport", M.airportLong],
  ])("rejects %j", (patch, path, message) => {
    expect(errors({ ...valid, ...patch } as TravelProfileValues)[path]).toBe(message);
  });

  it("sends empty optional fields as null", () => {
    expect(
      toApi({ ...valid, dateOfBirth: "", residence: "", homeAirport: "  ", currency: "" }),
    ).toEqual({
      citizenships: ["RU"],
      passport_expiry: "2030-08-15",
      date_of_birth: null,
      residence: null,
      home_airport: null,
      currency: null,
    });
  });
});
