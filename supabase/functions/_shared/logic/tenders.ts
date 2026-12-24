// Praćenje tendera za mernu opremu (Nikola, 23.10.2026): kommuner ne odgovaraju na cold mejl, pa jednom nedeljno
// pretražujemo evropsku bazu TED i javljamo nove objave mejlom. Elemtech AB (Švedska) konkuriše u celoj EU:
// za EU se prate otvoreni tenderi po CPV kodu i skeneri po ključnim rečima, za Švedsku još i ključne reči, najave i dodele ugovora.
// 03.11.2026: uz svaku objavu čuvamo i vrednost, broj lotova i da li je kriterijum samo cena, da se slabe prilike vide odmah.
// 24.12.2026 (pravilnik go/no-go): procenat je samo filter; odluku daje provera dokumentacije po pravilniku.
// Čuvamo i ID postupka (izmene objave se spajaju sa originalom), link do dokumentacije, uslove kvalifikacije i kriterijume.

import { tenderFit } from "./tenderFit.ts";

export const TED_SEARCH_URL = "https://api.ted.europa.eu/v3/notices/search";

/** CPV: instrumenti za premer (38290000), oprema za premer (38296000), teodoliti (38294000), merni instrumenti za premer (38295000). */
const CPV = ["38290000", "38294000", "38295000", "38296000"];
const KEYWORDS = [
  "totalstation",
  "totalstationer",
  "GNSS",
  "lantmäteriutrustning",
  "lantmäteriinstrument",
  "mätprisma",
  "prismor",
  "avvägningsinstrument",
  '"laser tracker"',
  '"geodetisk utrustning"',
  '"geodetiska mätinstrument"',
  // Lantmäteriet je 2026. tender "Geodetisk mätutrustning med tillhörande systemlösningar" objavio pod CPV 51000000/38300000.
  // Same reči "geodetisk" i "geodetiska" donose uglavnom usluge merenja, pa ostaju samo izrazi za opremu.
  '"geodetisk mätutrustning"',
];
/** Skeneri (ručni, statični, SLAM, LiDAR) i mobile mapping u celoj EU: često nose CPV za softver ili usluge, pa ih CPV ne hvata. */
const SCANNER_KEYWORDS = [
  "laserscanner",
  "laserscanners",
  "laserskanner",
  "Laserscanning",
  "laserskanning",
  "LiDAR",
  '"SLAM LiDAR"',
  '"LiDAR SLAM"',
  "Punktwolke",
  '"laser scanner"',
  '"laser scanners"',
  '"scanner laser"',
  '"scanners laser"',
  '"skaner laserowy"',
  '"3D scanner"',
  '"scanner 3D"',
  '"skaner 3D"',
  '"escáner láser"',
  '"terrestrial laser"',
  '"nuage de points"',
  '"mobile mapping"',
  "Mobile-Mapping-System",
];
/** Otvoreni pozivi za ponude. */
const OPEN_TYPES = ["cn-standard", "cn-social"];
/** Za Švedsku i najave i dodele ugovora (dodela kaže ko je dobio i kada se ugovor obnavlja). */
const SE_TYPES = [...OPEN_TYPES, "pin-only", "pin-cfc-standard", "pin-tran", "can-standard"];
export const TED_FIELDS = [
  "publication-number",
  "buyer-country",
  "notice-title",
  "buyer-name",
  "publication-date",
  "classification-cpv",
  "notice-type",
  "deadline-receipt-tender-date-lot",
  "description-lot",
  "identifier-lot",
  "framework-maximum-value-lot",
  "BT-27-Lot",
  "BT-27-Lot-Currency",
  "BT-27-Procedure",
  "BT-27-Procedure-Currency",
  "award-criterion-type-lot",
  "award-criterion-name-lot",
  "award-criterion-number-lot",
  "procedure-identifier",
  "change-notice-version-identifier",
  "document-url-lot",
  "selection-criterion-description-lot",
];

// TED za FT~(a OR b) vraća nula rezultata, pa svaka reč dobija svoj FT~.
const anyText = (words: string[]) => words.map((w) => `FT~${w}`).join(" OR ");

/** sinceYmd u obliku 20261019. */
export function tedQuery(sinceYmd: string): string {
  const cpv = `classification-cpv IN (${CPV.join(" ")})`;
  const eu = `(notice-type IN (${OPEN_TYPES.join(" ")}) AND (${cpv} OR ${anyText(SCANNER_KEYWORDS)}))`;
  const se = `(buyer-country=SWE AND notice-type IN (${SE_TYPES.join(" ")}) AND (${cpv} OR ${anyText(KEYWORDS)}))`;
  return `(${eu} OR ${se}) AND publication-date>=${sinceYmd}`;
}

export interface Tender {
  publication_number: string;
  country: string | null;
  published_on: string;
  buyer: string | null;
  title: string;
  notice_type: string;
  cpv: string | null;
  deadline: string | null;
  url: string;
  /** Procena uklapanja u našu ponudu, 5–95 (tenderFit); null za objave sačuvane pre procene. */
  fit: number | null;
  fit_note: string | null;
  /** Procenjena ili maksimalna vrednost (okvir), ako je naručilac objavio. */
  value: number | null;
  value_currency: string | null;
  lots: number | null;
  /** true: jedini kriterijum je cena; null: TED ne kaže. */
  price_only: boolean | null;
  /** ID postupka (BT-04): isti za originalnu objavu i sve njene izmene. */
  procedure_id?: string | null;
  /** Objava koju ova izmena menja (BT-758), ako je izmena. */
  previous_notice?: string | null;
  docs_url?: string | null;
  selection_criteria?: string | null;
  award_criteria?: string | null;
}

const pick = (v: unknown): string | null => {
  if (v == null) return null;
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return pick(v[0]);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return pick(o.swe ?? o.eng ?? Object.values(o)[0]);
  }
  return String(v);
};

const titleFor = (v: unknown, country: string | null): string | null => {
  if (v && typeof v === "object" && !Array.isArray(v) && country !== "SWE") {
    const o = v as Record<string, unknown>;
    if (o.eng) return pick(o.eng);
  }
  return pick(v);
};

const day = (s: string | null) => (s ? s.slice(0, 10) : null);

/** Svi tekstovi jednog polja (svi jezici, svi lotovi), za procenu uklapanja. */
const allText = (v: unknown): string[] => {
  if (v == null) return [];
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(allText);
  if (typeof v === "object") return Object.values(v as Record<string, unknown>).flatMap(allText);
  return [String(v)];
};

const nums = (v: unknown): number[] => allText(v).map(Number).filter((n) => Number.isFinite(n) && n > 0);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/**
 * Zbir po lotovima. Neki naručioci upišu ukupnu procenu na svaki "lot" (Göteborg 833685: 3 × 3,5 mil. SEK, a lotovi su
 * zapravo delovi dokumentacije); ako su svi lotovi jednaki vrednosti postupka, to je jedna vrednost, ne zbir.
 */
const lotSum = (lots: number[], procedure: number): number => {
  if (lots.length > 1 && procedure > 0 && lots.every((v) => v === lots[0]) && lots[0] === procedure) return procedure;
  return sum(lots);
};

/** Najveća objavljena vrednost: okvir (zbir lotova), procena po lotovima ili za ceo postupak. */
export function noticeValue(n: Record<string, unknown>): { value: number | null; currency: string | null } {
  const procedure = sum(nums(n["BT-27-Procedure"]));
  const value = Math.max(
    lotSum(nums(n["framework-maximum-value-lot"]), procedure),
    lotSum(nums(n["BT-27-Lot"]), procedure),
    procedure,
  );
  if (!value) return { value: null, currency: null };
  return { value: Math.round(value), currency: pick(n["BT-27-Procedure-Currency"]) ?? pick(n["BT-27-Lot-Currency"]) ?? "EUR" };
}

const uniq = (a: string[]) => [...new Set(a.map((s) => s.trim()).filter(Boolean))];
const clip = (s: string, max = 4000) => (s ? (s.length > max ? `${s.slice(0, max)} …` : s) : null);

/** Tekst polja na jednom jeziku: engleski, pa švedski za Švedsku, pa prvi koji postoji. */
const langText = (v: unknown, country: string | null): string[] => {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    const k = o.eng ? "eng" : country === "SWE" && o.swe ? "swe" : Object.keys(o)[0];
    return k ? allText(o[k]) : [];
  }
  return allText(v);
};

/** Kriterijumi za dodelu sa ponderima, npr. "Price 40; Quality 60". */
function awardCriteria(n: Record<string, unknown>): string | null {
  const names = langText(n["award-criterion-name-lot"], pick(n["buyer-country"]));
  const weights = allText(n["award-criterion-number-lot"]);
  if (!names.length) return null;
  return clip(uniq(names.map((name, i) => (weights[i] ? `${name} ${weights[i]}` : name))).join("; "), 1000);
}

/** TED naslov je "Zemlja – CPV naziv – naslov naručioca"; za procenu treba samo naslov naručioca. */
const ownTitle = (s: string) => s.split(" – ").slice(2).join(" – ") || s;

// deno-lint-ignore no-explicit-any
export function parseNotices(body: any): Tender[] {
  return (body?.notices ?? []).map((n: Record<string, unknown>) => {
    const no = String(n["publication-number"]);
    const cpv = pick(n["classification-cpv"]);
    const title = titleFor(n["notice-title"], pick(n["buyer-country"])) ?? "(bez naslova)";
    const fit = tenderFit([ownTitle(title), ...allText(n["description-lot"])].join(" \n "), cpv);
    const { value, currency } = noticeValue(n);
    const lotIds = new Set(allText(n["identifier-lot"]));
    const criteria = allText(n["award-criterion-type-lot"]);
    const procedureId = pick(n["procedure-identifier"]);
    const previous = pick(n["change-notice-version-identifier"]);
    return {
      publication_number: no,
      country: pick(n["buyer-country"]),
      published_on: day(pick(n["publication-date"]))!,
      buyer: pick(n["buyer-name"]),
      // TED prevodi naslov na sve jezike: švedski za Švedsku, engleski za ostale zemlje.
      title,
      notice_type: String(n["notice-type"] ?? ""),
      cpv,
      deadline: day(pick(n["deadline-receipt-tender-date-lot"])),
      url: `https://ted.europa.eu/sv/notice/-/detail/${no}`,
      fit: fit.score,
      fit_note: fit.note,
      value,
      value_currency: currency,
      lots: lotIds.size || null,
      price_only: criteria.length ? criteria.every((c) => c === "price") : null,
      procedure_id: procedureId,
      // BT-758 je ponekad ID verzije (uuid-01), a ne broj objave; čuvamo samo broj objave.
      previous_notice: previous && previous !== no && /^\d+-\d{4}$/.test(previous) ? previous : null,
      docs_url: pick(n["document-url-lot"]),
      selection_criteria: clip(uniq(langText(n["selection-criterion-description-lot"], pick(n["buyer-country"]))).join("\n")),
      award_criteria: awardCriteria(n),
    };
  });
}

/** Kratak opis uslova za mejl: vrednost, lotovi, kriterijum. Prazno ako TED ništa ne kaže. */
export function terms(t: Pick<Tender, "value" | "value_currency" | "lots" | "price_only">): string {
  const parts: string[] = [];
  if (t.value) {
    const v = t.value >= 1e6 ? `${(t.value / 1e6).toFixed(1)} mil.` : t.value >= 1e3 ? `${Math.round(t.value / 1e3)} hilj.` : String(t.value);
    parts.push(`vrednost ${v} ${t.value_currency ?? "EUR"}`);
  }
  if (t.lots) parts.push(t.lots === 1 ? "1 lot (ponuda za sve stavke)" : `${t.lots} lotova`);
  if (t.price_only === true) parts.push("kriterijum samo cena");
  else if (t.price_only === false) parts.push("cena i kvalitet");
  return parts.join(", ");
}

const isAward = (t: Tender) => t.notice_type.startsWith("can");
const isPrior = (t: Tender) => t.notice_type.startsWith("pin");

/** Nazivi zemalja za mejl (ISO 3166-1 alpha-3 iz TED-a). */
const COUNTRY: Record<string, string> = {
  SWE: "Švedska", AUT: "Austrija", BEL: "Belgija", BGR: "Bugarska", CYP: "Kipar", CZE: "Češka", DEU: "Nemačka",
  DNK: "Danska", ESP: "Španija", EST: "Estonija", FIN: "Finska", FRA: "Francuska", GRC: "Grčka", HRV: "Hrvatska",
  HUN: "Mađarska", IRL: "Irska", ITA: "Italija", LTU: "Litvanija", LUX: "Luksemburg", LVA: "Letonija", MLT: "Malta",
  NLD: "Holandija", POL: "Poljska", PRT: "Portugalija", ROU: "Rumunija", SVK: "Slovačka", SVN: "Slovenija",
  NOR: "Norveška", ISL: "Island", CHE: "Švajcarska",
};
const countryName = (c: string | null) => (c ? (COUNTRY[c] ?? c) : "?");

/** Pragovi za grupe u mejlu. */
export const FIT_GOOD = 60;
export const FIT_MAYBE = 25;

/** Procena iz baze; starije objave bez procene dobijaju je iz naslova. */
const fitOf = (t: Tender) =>
  t.fit != null ? { score: t.fit, note: t.fit_note } : tenderFit(ownTitle(t.title), t.cpv);

/** Nedeljni mejl, ili null ako nema novih objava. Otvoreni tenderi po proceni uklapanja, najbolji prvi. */
export function buildTenderDigest(
  date: string,
  tenders: Tender[],
  /** ID-jevi postupaka koji su već javljeni ranije: nova objava istog postupka je izmena, ne novi tender. */
  knownProcedures: Set<string> = new Set(),
): { subject: string; text: string } | null {
  if (!tenders.length) return null;
  const line = (t: Tender) => {
    const f = fitOf(t);
    const cond = terms(t);
    return [
      `- [${f.score}%] ${countryName(t.country)}, ${t.buyer ?? "?"}: ${ownTitle(t.title)}`,
      `  ${f.note}`,
      ...(cond ? [`  ${cond}`] : []),
      `  Objavljeno ${t.published_on}${t.deadline ? `, rok ${t.deadline}` : ""}`,
      `  ${t.url}`,
    ].join("\n");
  };
  const short = (t: Tender) => `- [${fitOf(t).score}%] ${countryName(t.country)}, ${t.buyer ?? "?"}: ${ownTitle(t.title)}\n  ${t.url}`;
  const byFit = (a: Tender, b: Tender) =>
    fitOf(b).score - fitOf(a).score || (a.country === "SWE" ? -1 : b.country === "SWE" ? 1 : 0);
  // Izmena: isti postupak je već javljen, ili ga u ovoj turi ima ranija objava.
  const seen = new Set(knownProcedures);
  const changes: Tender[] = [];
  const fresh: Tender[] = [];
  for (const t of [...tenders].sort((a, b) => a.published_on.localeCompare(b.published_on))) {
    if (t.procedure_id && seen.has(t.procedure_id) && !isAward(t)) changes.push(t);
    else fresh.push(t);
    if (t.procedure_id) seen.add(t.procedure_id);
  }
  const open = fresh.filter((t) => !isAward(t) && !isPrior(t)).sort(byFit);
  const prior = fresh.filter(isPrior).sort(byFit);
  const awards = fresh.filter(isAward);
  const good = open.filter((t) => fitOf(t).score >= FIT_GOOD);
  const maybe = open.filter((t) => fitOf(t).score >= FIT_MAYBE && fitOf(t).score < FIT_GOOD);
  const weak = open.filter((t) => fitOf(t).score < FIT_MAYBE);

  const parts = [
    `Nove objave za geodetsku opremu, skenere i pribor u bazi TED (${date}).`,
    "Procenat je samo filter iz naslova i opisa, nije šansa ni odluka. Odluku GO / NO-GO daje provera dokumentacije po pravilniku (8 pravila, citat za svaki razlog).",
  ];
  if (good.length) parts.push("", `ZA PROVERU DOKUMENTACIJE, filter ${FIT_GOOD}% i više (${good.length}):`, ...good.map(line));
  if (maybe.length) parts.push("", `MOGUĆE, PROVERITI (${maybe.length}):`, ...maybe.map(line));
  if (weak.length) parts.push("", `SLABO SE UKLAPA, samo da znamo da postoje (${weak.length}):`, ...weak.map(short));
  if (changes.length) {
    parts.push(
      "",
      `IZMENE VEĆ JAVLJENIH TENDERA, nije novi tender (${changes.length}):`,
      ...changes.map((t) => `${short(t)}${t.previous_notice ? `\n  menja objavu ${t.previous_notice}` : ""}${t.deadline ? `, rok ${t.deadline}` : ""}`),
    );
  }
  if (prior.length) parts.push("", `ŠVEDSKA, NAJAVE I UPITI ZA INFORMACIJE (${prior.length}):`, ...prior.map(line));
  if (awards.length) parts.push("", `ŠVEDSKA, DODELJENI UGOVORI, za praćenje konkurencije i obnove (${awards.length}):`, ...awards.map(short));
  parts.push(
    "",
    "Ako neki tender odgovara našoj ponudi, pošalji link u projekat i pripremam analizu i ponudu na jeziku tendera.",
    "TED ima samo veće nabavke; male nabavke švedskih kommuna stižu preko švedskih portala.",
  );
  const subject = good.length
    ? `[Tenderi EU] Za proveru dokumentacije: ${good.length}, ukupno novih objava: ${tenders.length}`
    : `[Tenderi EU] ${tenders.length} ${tenders.length === 1 ? "nova objava" : "novih objava"} za geodetsku opremu`;
  return { subject, text: parts.join("\n") };
}
