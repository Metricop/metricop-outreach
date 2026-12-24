import { describe, expect, it } from "vitest";
import { buildTenderDigest, parseNotices, tedQuery } from "../../supabase/functions/_shared/logic/tenders.ts";

const notice = (no: string, type: string, deadline?: string) => ({
  "publication-number": no,
  "buyer-country": ["SWE"],
  "notice-title": { swe: "Sverige – Instrument för lantmäteri – Geodetiska mätinstrument", eng: "Sweden – Surveying" },
  "buyer-name": { swe: ["Kalmar kommun"] },
  "publication-date": "2025-07-07+02:00",
  "classification-cpv": ["38290000", "38290000"],
  "notice-type": type,
  ...(deadline ? { "deadline-receipt-tender-date-lot": [deadline] } : {}),
});

describe("tedQuery", () => {
  it("cela EU po CPV-u, Švedska još i po ključnim rečima", () => {
    const q = tedQuery("20261019");
    expect(q).toContain("(notice-type IN (cn-standard cn-social) AND (classification-cpv IN");
    expect(q).toContain("buyer-country=SWE");
    expect(q).toContain("38296000");
    expect(q).toContain('FT~"geodetisk mätutrustning"');
    expect(q).toContain("FT~laserscanner OR ");
    expect(q).not.toContain("FT~(");
    expect(q).toContain("publication-date>=20261019");
  });
});

describe("parseNotices", () => {
  it("uzima švedski naslov, naručioca, rok i link", () => {
    const [t] = parseNotices({ notices: [notice("438954-2025", "cn-standard", "2025-09-08Z")] });
    expect(t).toEqual({
      publication_number: "438954-2025",
      country: "SWE",
      published_on: "2025-07-07",
      buyer: "Kalmar kommun",
      title: "Sverige – Instrument för lantmäteri – Geodetiska mätinstrument",
      notice_type: "cn-standard",
      cpv: "38290000",
      deadline: "2025-09-08",
      url: "https://ted.europa.eu/sv/notice/-/detail/438954-2025",
      fit: 60,
      fit_note: "geodetska oprema",
      value: null,
      value_currency: null,
      lots: null,
      price_only: null,
      procedure_id: null,
      previous_notice: null,
      docs_url: null,
      selection_criteria: null,
      award_criteria: null,
    });
  });
  it("van Švedske engleski naslov", () => {
    const [t] = parseNotices({ notices: [{ ...notice("1-2026", "cn-standard"), "buyer-country": ["DEU"] }] });
    expect(t.title).toBe("Sweden – Surveying");
  });
  it("prazan odgovor", () => {
    expect(parseNotices({})).toEqual([]);
  });
});

describe("buildTenderDigest", () => {
  it("bez novih objava nema mejla", () => {
    expect(buildTenderDigest("2026-10-26", [])).toBeNull();
  });
  it("razdvaja otvorene tendere po šansi, najave i dodele", () => {
    const ts = parseNotices({
      notices: [notice("1-2026", "cn-standard", "2026-11-20Z"), notice("2-2026", "pin-only"), notice("3-2026", "can-standard")],
    });
    const d = buildTenderDigest("2026-10-26", ts)!;
    expect(d.subject).toBe("[Tenderi EU] Za proveru dokumentacije: 1, ukupno novih objava: 3");
    expect(d.text).toContain("ZA PROVERU DOKUMENTACIJE, filter 60% i više (1):");
    expect(d.text).toContain("- [60%] Švedska, Kalmar kommun: Geodetiska mätinstrument");
    expect(d.text).toContain("rok 2026-11-20");
    expect(d.text).toContain("NAJAVE I UPITI ZA INFORMACIJE (1):");
    expect(d.text).toContain("DODELJENI UGOVORI");
  });
  it("najbolja šansa prva, slabi tenderi na kraju", () => {
    const ts = parseNotices({ notices: [notice("1-2026", "cn-standard"), notice("2-2026", "cn-standard"), notice("3-2026", "cn-standard")] });
    Object.assign(ts[0], { country: "DEU", fit: 85, fit_note: "pribor" });
    Object.assign(ts[1], { country: "BEL", fit: 40, fit_note: "dronovi i USV" });
    Object.assign(ts[2], { fit: 5, fit_note: "ne prepoznajem opremu iz naše ponude" });
    const t = buildTenderDigest("2026-10-26", ts)!.text;
    expect(t.indexOf("[85%] Nemačka")).toBeLessThan(t.indexOf("MOGUĆE, PROVERITI (1):"));
    expect(t.indexOf("[40%] Belgija")).toBeLessThan(t.indexOf("SLABO SE UKLAPA"));
    expect(t.indexOf("SLABO SE UKLAPA")).toBeLessThan(t.indexOf("[5%] Švedska"));
  });
  it("stara objava bez procene dobija je iz naslova", () => {
    const [t] = parseNotices({ notices: [notice("1-2026", "cn-standard")] });
    const d = buildTenderDigest("2026-10-26", [{ ...t, fit: null, fit_note: null }])!;
    expect(d.text).toContain("[60%] Švedska");
  });
  it("samo dodele: naslov broji objave", () => {
    const d = buildTenderDigest("2026-10-26", parseNotices({ notices: [notice("3-2026", "can-standard")] }))!;
    expect(d.subject).toBe("[Tenderi EU] 1 nova objava za geodetsku opremu");
  });
});

describe("izmene istog postupka (Jarosław 755977 → 862718)", () => {
  it("objava postupka koji je već javljen ide u IZMENE, ne kao nov tender", () => {
    const ts = parseNotices({
      notices: [
        { ...notice("862718-2026", "cn-standard", "2026-12-29Z"), "procedure-identifier": ["15bf8a10"], "change-notice-version-identifier": ["816847-2026"] },
        notice("2-2026", "cn-standard", "2027-01-20Z"),
      ],
    });
    expect(ts[0].procedure_id).toBe("15bf8a10");
    expect(ts[0].previous_notice).toBe("816847-2026");
    const d = buildTenderDigest("2026-12-28", ts, new Set(["15bf8a10"]))!;
    expect(d.text).toContain("IZMENE VEĆ JAVLJENIH TENDERA, nije novi tender (1):");
  });
  it("BT-758 sa uuid verzijom se ne čuva kao prethodna objava", () => {
    const [t] = parseNotices({ notices: [{ ...notice("1-2026", "cn-standard"), "change-notice-version-identifier": ["3f1c2e9a-1111-2222-3333-444455556666-01"] }] });
    expect(t.previous_notice).toBeNull();
  });
});
