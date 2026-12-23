import { describe, expect, it } from "vitest";
import { composeEmail, textToHtml } from "@logic/compose.ts";

const base = {
  firstSubject: "Saradnja za {{firma}}",
  vars: { ime: "Marko", firma: "Geo Plan", grad: "Niš", personalizacija: "" },
  signature: "Nikola\nMetricop",
};

describe("composeEmail", () => {
  it("korak 1: popunjen naslov, tekst i potpis", () => {
    const e = composeEmail({ ...base, stepNo: 1, subject: "Saradnja za {{firma}}", body: "Zdravo, {{ime}},\n\n{{personalizacija}}\nPišem iz Metricopa." });
    expect(e.subject).toBe("Saradnja za Geo Plan");
    expect(e.text).toBe("Zdravo, Marko,\n\nPišem iz Metricopa.\n\nNikola\nMetricop");
    expect(e.html).toContain("<div>Nikola</div><div>Metricop</div>");
  });
  it("follow-up dobija Re: i naslov prvog koraka", () => {
    const e = composeEmail({ ...base, stepNo: 2, subject: "ignorisano", body: "Samo da proverim." });
    expect(e.subject).toBe("Re: Saradnja za Geo Plan");
  });
  it("test mod dodaje [TEST] na početak naslova", () => {
    expect(composeEmail({ ...base, stepNo: 1, subject: "Zdravo", body: "x", testMode: true }).subject).toBe("[TEST] Zdravo");
    expect(composeEmail({ ...base, stepNo: 3, subject: null, body: "x", testMode: true }).subject).toBe("[TEST] Re: Saradnja za Geo Plan");
  });
  it("potpis: podebljano, linkovi i logo u HTML-u; tekst bez oznaka i bez slike", () => {
    const signature = "Med vänlig hälsning,\n\n**Marcus** | Sales Manager\nmarcus@metricop-geo.com\nwww.metricop.se\n![Metricop](https://example.com/logo.png)";
    const e = composeEmail({ ...base, signature, stepNo: 2, subject: null, body: "Hej" });
    expect(e.text).toBe("Hej\n\nMed vänlig hälsning,\n\nMarcus | Sales Manager\nmarcus@metricop-geo.com\nwww.metricop.se");
    expect(e.html).toContain("<div><strong>Marcus</strong> | Sales Manager</div>");
    expect(e.html).toContain('<a href="mailto:marcus@metricop-geo.com">marcus@metricop-geo.com</a>');
    expect(e.html).toContain('<a href="https://www.metricop.se">www.metricop.se</a>');
    expect(e.html).toContain('<img src="https://example.com/logo.png" alt="Metricop" width="96"');
    expect(e.html.endsWith("</div></div>")).toBe(true);
  });
  it("logo sa zadatom širinom: ![alt|240](url)", () => {
    const e = composeEmail({ ...base, signature: "Warm regards,\nThe Metricop team\n![Metricop|240](https://example.com/logo.png)", stepNo: 2, subject: null, body: "Hi" });
    expect(e.html).toContain('<img src="https://example.com/logo.png" alt="Metricop" width="240"');
    expect(e.text).toBe("Hi\n\nWarm regards,\nThe Metricop team");
    const big = composeEmail({ ...base, signature: "![Metricop|999](https://example.com/logo.png)", stepNo: 2, subject: null, body: "Hi" });
    expect(big.html).toContain('width="600"');
  });
  it("ulica i poštanski broj su u našem linku obojenom kao tekst, tekst ostaje čist", () => {
    const e = composeEmail({ ...base, signature: "Glöstorps Röseväg 13\n417 45 Göteborg\nwww.metricop.se", stepNo: 2, subject: null, body: "Hej" });
    expect(e.html).toContain('style="color:#222222;text-decoration:none">Glöstorps Röseväg 13</a></div>');
    expect(e.html).toContain('style="color:#222222;text-decoration:none">417 45 Göteborg</a></div>');
    expect(e.html).toContain('<a href="https://www.metricop.se">www.metricop.se</a>');
    expect(e.text).toBe("Hej\n\nGlöstorps Röseväg 13\n417 45 Göteborg\nwww.metricop.se");
  });
  it("ulica sa kućnim brojem je u našem linku obojenom kao tekst, da je Gmail ne bi pretvorio u plavi link", () => {
    const e = composeEmail({ ...base, signature: "Kralja Stefana Prvovenčanog 6\nPIB: 115596395 | MB: 22181335\n+381 64 143 3840", stepNo: 2, subject: null, body: "Dan" });
    expect(e.html).toContain('<div><a href="https://www.google.com/maps/search/?api=1&amp;query=Kralja%20Stefana%20Prvoven%C4%8Danog%206" style="color:#222222;text-decoration:none">Kralja Stefana Prvovenčanog 6</a></div>');
    expect(e.html).toContain("<div>PIB: &zwnj;1");
    expect(e.html).toContain("<div>+&zwnj;3&zwnj;8&zwnj;1");
    expect(composeEmail({ ...base, signature: "30 N Gould St Ste R\nSheridan, WY 82801, USA\nEIN: 38-4287798", stepNo: 2, subject: null, body: "Hi" }).html).toContain(
      'text-decoration:none">Sheridan, WY 82801, USA</a></div><div>EIN: &zwnj;3&zwnj;8-',
    );
    expect(e.text).toBe("Dan\n\nKralja Stefana Prvovenčanog 6\nPIB: 115596395 | MB: 22181335\n+381 64 143 3840");
  });
  it("red _iskošeno_ ispod logoa: sitna siva napomena u HTML-u, bez donjih crta u tekstu", () => {
    const signature = "Nikola\n![Metricop](https://example.com/logo.png)\n\n_Ako ne želite da vam pišemo, samo odgovorite._";
    const e = composeEmail({ ...base, signature, stepNo: 2, subject: null, body: "Dan" });
    expect(e.html).toContain('<br><div style="color:#555555;font-style:italic">Ako ne želite da vam pišemo, samo odgovorite.</div>');
    expect(e.text).toBe("Dan\n\nNikola\n\nAko ne želite da vam pišemo, samo odgovorite.");
  });
  it("bez potpisa nema praznih redova na kraju", () => {
    expect(composeEmail({ ...base, signature: "", stepNo: 2, subject: null, body: "Tekst\n\n" }).text).toBe("Tekst");
  });
});

describe("textToHtml", () => {
  it("escape i pasusi, bez slika", () => {
    expect(textToHtml("A <b> & B\nC\n\nD")).toBe(
      '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222222"><p style="color:#222222">A &lt;b&gt; &amp; B<br>C</p><p style="color:#222222">D</p></div>',
    );
  });

  it("linkovi u potpisu i tekstu vode na https, adresa na mailto", () => {
    const html = textToHtml(
      "Specs: https://metricop.com/collections/handheld-lidar-scanners.\n\nnikola@metricop.com | metricop.com\nwww.metricop.rs",
    );
    expect(html).toContain('<a href="https://metricop.com/collections/handheld-lidar-scanners">https://metricop.com/collections/handheld-lidar-scanners</a>.');
    expect(html).toContain('<a href="mailto:nikola@metricop.com">nikola@metricop.com</a> | <a href="https://metricop.com">metricop.com</a>');
    expect(html).toContain('<a href="https://www.metricop.rs">www.metricop.rs</a>');
  });

  it("ne pravi link od reči sa tačkom koje nisu domen", () => {
    expect(textToHtml("Kralja Stefana 6. Niš, Srbija")).not.toContain("<a ");
  });

  it("link sa imenom: čitalac vidi ime, link vodi na punu adresu", () => {
    const html = textToHtml("See [the Trion lineup](https://metricop.com/lp/fjd/lidar?utm_source=email&utm_campaign=x) here.");
    expect(html).toContain('See <a href="https://metricop.com/lp/fjd/lidar?utm_source=email&amp;utm_campaign=x">the Trion lineup</a> here.');
    expect(html).not.toContain(">https://");
  });
});

describe("link sa imenom u tekstualnoj verziji", () => {
  it("postaje ime (adresa)", () => {
    const e = composeEmail({ ...base, signature: "", stepNo: 2, subject: null, body: "Look at [the page](https://metricop.com/lp) please." });
    expect(e.text).toBe("Look at the page (https://metricop.com/lp) please.");
    expect(e.html).toContain('<a href="https://metricop.com/lp">the page</a>');
  });
});

describe("ime potpisnika (## red)", () => {
  const sig = "Best regards,\n\n## **Nikola Miladinovic**\nSurveying Engineer | Founder, Metricop";
  it("u HTML-u je ime podebljano i 17px", () => {
    const { html } = composeEmail({ ...base, stepNo: 1, subject: "S", body: "Tekst", signature: sig });
    expect(html).toContain('<div style="font-size:17px;font-weight:bold">Nikola Miladinovic</div>');
    expect(html).not.toContain("##");
  });
  it("u tekstualnoj verziji nema ## ni zvezdica", () => {
    const { text } = composeEmail({ ...base, stepNo: 1, subject: "S", body: "Tekst", signature: sig });
    expect(text).toContain("\nNikola Miladinovic\nSurveying Engineer");
    expect(text).not.toMatch(/##|\*\*/);
  });
});
