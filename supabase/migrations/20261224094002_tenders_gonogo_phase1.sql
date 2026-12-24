-- Faza 1 go/no-go (Nikola 2026-12-24): TED polja za proveru i tabela za procene po pravilniku.
-- Primenjeno na metricop-abm 2026-12-24 (verzija 20261224094002); ovaj fajl je zapis u git-u.
alter table outreach.tenders
  add column if not exists procedure_id text,
  add column if not exists previous_notice text,
  add column if not exists docs_url text,
  add column if not exists selection_criteria text,
  add column if not exists award_criteria text;
create index if not exists tenders_procedure_id_idx on outreach.tenders (procedure_id);

create table if not exists outreach.tender_assessments (
  id uuid primary key default gen_random_uuid(),
  publication_number text not null references outreach.tenders (publication_number) on delete cascade,
  assessed_at timestamptz not null default now(),
  verdict text not null check (verdict in ('GO', 'NO-GO', 'NE ZNAM')),
  main_reason text not null,
  -- [{rule:1..8, result:'ispunjeno'|'nije'|'nepoznato', quote, source}]
  rules jsonb not null default '[]'::jsonb,
  proposed_model text,
  rough_price numeric,
  rough_price_currency text,
  questions_deadline timestamptz,
  missing text,
  docs_read text[],
  assessed_by text not null default 'claude',
  confirmed_verdict text check (confirmed_verdict in ('GO', 'NO-GO')),
  confirmed_at timestamptz,
  confirmed_note text
);
create index if not exists tender_assessments_pub_idx on outreach.tender_assessments (publication_number, assessed_at desc);
alter table outreach.tender_assessments enable row level security;
create policy tender_assessments_team_read on outreach.tender_assessments for select to authenticated using (outreach.is_team_member());
grant select on outreach.tender_assessments to authenticated;
