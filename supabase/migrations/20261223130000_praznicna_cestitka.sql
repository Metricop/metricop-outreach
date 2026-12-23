-- Praznična čestitka kupcima i firmama sa aktivnom komunikacijom (Nikola 23.12.2026).
-- Grupa sa allow_customers = true sme da piše postojećim kupcima iz CRM-u (ostale grupe ih i dalje preskaču),
-- ali nikad odjavljenima. Obe grupe kreću neaktivne i bez praznične pauze; uključuju se tek na Nikolin "kreni".

alter table outreach.groups add column if not exists allow_customers boolean not null default false;
comment on column outreach.groups.allow_customers is
  'true = grupa sme da šalje postojećim kupcima iz glavne aplikacije (npr. praznična čestitka); odjavljeni se i dalje preskaču.';

with seq as (
  insert into outreach.sequences (name, language)
  values ('Čestitka 2026 EN', 'en'), ('Čestitka 2026 SR', 'sr')
  returning id, name
)
insert into outreach.sequence_steps (sequence_id, step_no, wait_days, subject, body)
select seq.id, 1, 0, t.subject, t.body
from seq
join (values
  ('Čestitka 2026 EN', 'Happy holidays from the Metricop team',
   E'{{personalizacija}}\n\nAs 2026 comes to a close, we want to thank you for your trust and for working with us this year.\n\nWe wish you and your team happy holidays and a precise, successful 2027. We look forward to supporting your projects in the year ahead.'),
  ('Čestitka 2026 SR', 'Srećni praznici od Metricop tima',
   E'Poštovani,\n\nHvala vam na poverenju i saradnji u 2026. godini. Vama i vašem timu želimo srećne novogodišnje i božićne praznike i preciznu, uspešnu 2027.\n\nRadujemo se nastavku saradnje i novim projektima u novoj godini.')
) as t(name, subject, body) on t.name = seq.name;

insert into outreach.groups (code, name, description, mailbox_id, sequence_id, active, priority, signature, timezone, send_hour_from, send_hour_to, allow_customers)
select g.code, g.name, g.description,
       (select id from outreach.mailboxes where email = 'nikola@metricop-geo.com'),
       (select id from outreach.sequences where name = g.seq),
       false, 10, g.signature, g.tz, 8, 11, true
from (values
  ('CEST-EN', 'Čestitka 2026 – kupci i aktivni (EN)',
   'Praznična čestitka kupcima i firmama sa aktivnom komunikacijom van Srbije, jedan mejl bez follow-upa.',
   'Čestitka 2026 EN',
   E'Warm regards,\nThe Metricop team\n![Metricop|240](https://metricop-outreach.vercel.app/mail/metricop-logo-praznici.png)',
   'America/Chicago'),
  ('CEST-SR', 'Čestitka 2026 – kupci i aktivni (Srbija)',
   'Praznična čestitka kupcima i firmama sa aktivnom komunikacijom u Srbiji, jedan mejl bez follow-upa.',
   'Čestitka 2026 SR',
   E'Srdačan pozdrav,\nMetricop tim\n![Metricop|240](https://metricop-outreach.vercel.app/mail/metricop-logo-praznici.png)',
   'Europe/Belgrade')
) as g(code, name, description, seq, signature, tz)
where not exists (select 1 from outreach.groups x where x.code = g.code);
