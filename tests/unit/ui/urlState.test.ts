import { describe, expect, it } from "vitest";
import { parseUrlState, urlQuery } from "@/ui/urlState";

// The whole analysis lives in the URL (M4b): added and removed peers, prices per
// listed class and the shared price date. Nothing is stored on a server. Parsing is
// defensive: anything malformed is dropped, never guessed.

const parse = (query: string) => parseUrlState(new URLSearchParams(query));

describe("parseUrlState", () => {
  it("reads the documented example", () => {
    expect(
      parse(
        "add=TT,WSO&remove=HAYW&px=LII:500,CARR:52.1,WSO-B:450&pxdate=2026-10-28",
      ),
    ).toEqual({
      add: ["TT", "WSO"],
      remove: ["HAYW"],
      prices: { LII: "500", CARR: "52.1", "WSO-B": "450" },
      priceDate: "2026-10-28",
    });
  });

  it("is empty without parameters", () => {
    expect(parse("")).toEqual({ add: [], remove: [], prices: {} });
  });

  it("uppercases tickers, drops malformed ones and duplicates", () => {
    expect(parse("add=tt,,tt,1BAD,TOOLONGTICKER1,<script>,wso").add).toEqual([
      "TT",
      "WSO",
    ]);
  });

  it("keeps at most 12 added tickers", () => {
    const many = Array.from({ length: 15 }, (_, i) => `A${i}`).join(",");
    expect(parse(`add=${many}`).add).toHaveLength(12);
  });

  it("keeps only prices above 0 and below 1,000,000", () => {
    expect(
      parse("px=A:0,B:-5,C:1000000,D:abc,E:12.5,F:,G,H:1e3,I:999999.99").prices,
    ).toEqual({ E: "12.5", I: "999999.99" });
  });

  it("ignores a price date that isn't a real ISO date", () => {
    expect(parse("pxdate=2026-02-30").priceDate).toBeUndefined();
    expect(parse("pxdate=yesterday").priceDate).toBeUndefined();
  });

  it("uses only the first of a repeated parameter", () => {
    expect(parse("add=TT&add=WSO").add).toEqual(["TT"]);
  });

  it("ignores absurdly long parameters", () => {
    expect(parse(`add=${"A,".repeat(5000)}`).add.length).toBeLessThanOrEqual(
      12,
    );
    expect(parse(`px=${"A:1,".repeat(5000)}`).prices).toEqual({});
  });
});

describe("cik (M6: ticker changed or delisted)", () => {
  it("keeps a 10-digit CIK and drops anything else", () => {
    expect(parse("cik=0001069202").cik).toBe("0001069202");
    expect(parse("cik=1069202").cik).toBeUndefined();
    expect(parse("cik=00010692O2").cik).toBeUndefined();
  });

  it("writes it first, so a shared link names the company it was made for", () => {
    expect(
      urlQuery({
        cik: "0001069202",
        add: ["TT"],
        remove: [],
        prices: {},
      }),
    ).toBe("?cik=0001069202&add=TT");
  });

  it("round-trips with the rest of the state", () => {
    const state = {
      cik: "0001069202",
      add: [],
      remove: ["CARR"],
      prices: { LII: "500" },
    };
    expect(parse(urlQuery(state).slice(1))).toEqual(state);
  });
});

describe("urlQuery", () => {
  it("writes the documented shape, with readable commas and colons", () => {
    expect(
      urlQuery({
        add: ["TT", "WSO"],
        remove: ["HAYW"],
        prices: { LII: "500", CARR: "52.1", "WSO-B": "450" },
        priceDate: "2026-10-28",
      }),
    ).toBe(
      "?add=TT,WSO&remove=HAYW&px=LII:500,CARR:52.1,WSO-B:450&pxdate=2026-10-28",
    );
  });

  it("leaves out empty parts and invalid prices", () => {
    expect(urlQuery({ add: [], remove: [], prices: { LII: "" } })).toBe("");
    expect(
      urlQuery({ add: [], remove: [], prices: { LII: "abc", AAON: "100" } }),
    ).toBe("?px=AAON:100");
  });

  // The price box accepts "$1,234.50" (ui/pricing strips $, commas and spaces), so a
  // shared link must keep that price too, written in plain digits.
  it("keeps a price typed with a dollar sign, commas or spaces", () => {
    const query = urlQuery({
      add: [],
      remove: [],
      prices: { LII: "$1,234.50", AAON: "1 000" },
      priceDate: "2026-10-26",
      filled: { LII: "2026-10-23" },
    });
    expect(query).toBe(
      "?px=LII:1234.50,AAON:1000&pxdate=2026-10-26&pxav=LII:2026-10-23",
    );
  });

  it("round-trips", () => {
    const state = {
      add: ["TT"],
      remove: ["MIDD", "TNC"],
      prices: { LII: "500", "WSO-B": "450.25" },
      priceDate: "2026-10-26",
    };
    expect(parse(urlQuery(state).slice(1))).toEqual(state);
  });
});

describe("pxav: prices filled with the user's own key (v1.1)", () => {
  it("round-trips the filled tickers and their bar dates", () => {
    const state = parse(
      "px=LII:376.01,WSO-B:450&pxdate=2026-10-23&pxav=LII:2026-10-23",
    );
    expect(state.filled).toEqual({ LII: "2026-10-23" });
    expect(urlQuery(state)).toBe(
      "?px=LII:376.01,WSO-B:450&pxdate=2026-10-23&pxav=LII:2026-10-23",
    );
  });

  it("drops entries without a price, a real date or a clean shape", () => {
    expect(
      parse("px=LII:376.01&pxav=LII:2026-02-30,WSO:2026-10-23,lii:2026-10-23:x")
        .filled,
    ).toBeUndefined();
  });

  it("old links without pxav read as before", () => {
    expect(parse("px=LII:500&pxdate=2026-10-28")).not.toHaveProperty("filled");
  });

  it("never writes anything but tickers and dates", () => {
    const q = urlQuery({
      add: [],
      remove: [],
      prices: { LII: "376.01" },
      filled: { LII: "2026-10-23", "MYKEY<>": "2026-10-23" },
    });
    expect(q).toBe("?px=LII:376.01&pxav=LII:2026-10-23");
  });
});
