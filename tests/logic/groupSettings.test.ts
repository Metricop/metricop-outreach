import { describe, expect, it } from "vitest";
import { CRM_UNSUBSCRIBED_REASON, crmReasonBlocks, effectiveSender, effectiveSendWindow, effectiveSignature } from "@logic/groupSettings.ts";
import { isWithinSendWindow } from "@logic/schedule.ts";

const mailbox = {
  signature: "Nikola Miladinovic\nMetricop d.o.o.",
  timezone: "Europe/Belgrade",
  send_hour_from: 9,
  send_hour_to: 17,
};

describe("effectiveSignature", () => {
  it("bez potpisa grupe važi potpis mailboxa", () => {
    expect(effectiveSignature(mailbox, null)).toBe(mailbox.signature);
    expect(effectiveSignature(mailbox, { signature: "   " })).toBe(mailbox.signature);
  });
  it("potpis grupe zamenjuje potpis mailboxa", () => {
    expect(effectiveSignature(mailbox, { signature: "Nikola\nMetricop LLC\n" })).toBe("Nikola\nMetricop LLC");
  });
});

describe("effectiveSendWindow", () => {
  it("bez podešavanja grupe važi radno vreme mailboxa", () => {
    expect(effectiveSendWindow(mailbox, {})).toEqual({ timezone: "Europe/Belgrade", sendHourFrom: 9, sendHourTo: 17, pauseFrom: null, pauseTo: null });
  });
  it("američka grupa šalje po američkom vremenu sa istog naloga", () => {
    const us = effectiveSendWindow(mailbox, { timezone: "America/Chicago", send_hour_from: 9, send_hour_to: 16 });
    const rs = effectiveSendWindow(mailbox, null);
    // Utorak 13.10.2026. 16:00 UTC = 18:00 u Beogradu, 11:00 u Čikagu.
    const t = new Date("2026-10-13T16:00:00Z");
    expect(isWithinSendWindow(t, us)).toBe(true);
    expect(isWithinSendWindow(t, rs)).toBe(false);
    // Utorak 08:00 UTC = 10:00 u Beogradu, 03:00 u Čikagu.
    const m = new Date("2026-10-13T08:00:00Z");
    expect(isWithinSendWindow(m, us)).toBe(false);
    expect(isWithinSendWindow(m, rs)).toBe(true);
  });
  it("pauza grupe prelazi u radno vreme", () => {
    const w = effectiveSendWindow(mailbox, { pause_from: "2026-12-24", pause_to: "2027-01-01" });
    expect(w.pauseFrom).toBe("2026-12-24");
    expect(w.pauseTo).toBe("2027-01-01");
  });
});

describe("crmReasonBlocks", () => {
  it("obične grupe: svaki razlog iz glavne aplikacije zaustavlja slanje", () => {
    expect(crmReasonBlocks("Kupac u CRM-u (Firma)", { allow_customers: false })).toBe(true);
    expect(crmReasonBlocks("Kupac u CRM-u (Firma)", null)).toBe(true);
  });
  it("grupa za kupce: kupci prolaze, odjavljeni nikad", () => {
    expect(crmReasonBlocks("Kupac u CRM-u (Firma)", { allow_customers: true })).toBe(false);
    expect(crmReasonBlocks("Postojeći kupac (Firma)", { allow_customers: true })).toBe(false);
    expect(crmReasonBlocks(CRM_UNSUBSCRIBED_REASON, { allow_customers: true })).toBe(true);
  });
});

describe("effectiveSender", () => {
  const mailbox = { email: "nikola@metricop-geo.com", alias_email: null, display_name: "Nikola" };
  it("koristi alijas i ime grupe kad su popunjeni", () => {
    expect(effectiveSender(mailbox, { from_email: "team@metricop-geo.com", from_name: "Metricop Team" })).toEqual({
      alias_email: "team@metricop-geo.com",
      display_name: "Metricop Team",
    });
  });
  it("prazna polja grupe = mailbox", () => {
    expect(effectiveSender(mailbox, { from_email: " ", from_name: null })).toEqual({ alias_email: null, display_name: "Nikola" });
    expect(effectiveSender(mailbox, null)).toEqual({ alias_email: null, display_name: "Nikola" });
  });
});
