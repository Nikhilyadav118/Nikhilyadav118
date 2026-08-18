import { describe, expect, it } from "vitest";
import { originOk } from "../src/lib/api";

function req(origin?: string, host = "127.0.0.1:3000") {
  return new Request("http://127.0.0.1:3000/api/auth/session", {
    method: "POST",
    headers: origin ? { origin, host } : { host },
  });
}

describe("login origin checks", () => {
  it("allows missing origin", () => {
    expect(originOk(req())).toBe(true);
  });
  it("allows localhost and preview hosts", () => {
    expect(originOk(req("http://127.0.0.1:3000"))).toBe(true);
    expect(originOk(req("https://cursor.com"))).toBe(true);
  });
});
