// Posebna podešavanja grupe: potpis i radno vreme koji važe samo za tu grupu.
// Prazno polje znači "kao mailbox", pa jedan Gmail nalog može da šalje
// npr. srpsku grupu po beogradskom vremenu i američku po američkom.

import type { SendWindow } from "./schedule.ts";

export interface MailboxDefaults {
  signature: string | null;
  timezone: string;
  send_hour_from: number;
  send_hour_to: number;
}

export interface GroupOverrides {
  signature?: string | null;
  timezone?: string | null;
  send_hour_from?: number | null;
  send_hour_to?: number | null;
  pause_from?: string | null;
  pause_to?: string | null;
  from_email?: string | null;
  from_name?: string | null;
}

/** Potpis koji ide ispod mejlova iz grupe: potpis grupe, a ako ga nema, potpis mailboxa. */
export function effectiveSignature(mailbox: MailboxDefaults, group?: GroupOverrides | null): string | null {
  const own = group?.signature?.trim();
  return own ? own : mailbox.signature;
}

/** Pošiljalac grupe (npr. alijas team@ sa imenom "Metricop Team"); prazno polje = kao mailbox. */
export function effectiveSender(
  mailbox: { email: string; alias_email: string | null; display_name: string | null },
  group?: GroupOverrides | null,
): { alias_email: string | null; display_name: string | null } {
  return {
    alias_email: group?.from_email?.trim() || mailbox.alias_email,
    display_name: group?.from_name?.trim() || mailbox.display_name,
  };
}

/** Radno vreme grupe: svako polje grupe koje je popunjeno zamenjuje isto polje mailboxa. */
export function effectiveSendWindow(mailbox: MailboxDefaults, group?: GroupOverrides | null): SendWindow {
  return {
    timezone: group?.timezone || mailbox.timezone,
    sendHourFrom: group?.send_hour_from ?? mailbox.send_hour_from,
    sendHourTo: group?.send_hour_to ?? mailbox.send_hour_to,
    pauseFrom: group?.pause_from ?? null,
    pauseTo: group?.pause_to ?? null,
  };
}

/** Razlog iz crm_blocked za adresu odjavljenu u glavnoj aplikaciji. */
export const CRM_UNSUBSCRIBED_REASON = "Odjavljen u glavnoj aplikaciji";

/**
 * Da li razlog iz glavne aplikacije zaustavlja slanje u ovoj grupi. Grupa za postojeće kupce
 * (npr. praznična čestitka) sme da piše kupcima, ali nikad odjavljenima.
 */
export function crmReasonBlocks(reason: string, group?: { allow_customers?: boolean | null } | null): boolean {
  if (!group?.allow_customers) return true;
  return reason === CRM_UNSUBSCRIBED_REASON;
}
