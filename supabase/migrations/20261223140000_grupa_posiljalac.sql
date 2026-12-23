-- Pošiljalac po grupi: grupa može da šalje sa potvrđenog Gmail alijasa (Send mail as) i pod svojim imenom.
-- Prazno = adresa i ime iz mailboxa, kao do sada.
alter table outreach.groups add column if not exists from_email text;
alter table outreach.groups add column if not exists from_name text;

-- Praznična čestitka ide kao tim, sa alijasa team@metricop-geo.com.
update outreach.groups set from_email = 'team@metricop-geo.com', from_name = 'Metricop Team' where code = 'CEST-EN';
update outreach.groups set from_email = 'team@metricop-geo.com', from_name = 'Metricop tim' where code = 'CEST-SR';

-- Nikola 23.12: ispod čestitke ide i diskretan potpis tima (firma, adresa, mail, sajt), da kupci znaju ko piše.
update outreach.groups set signature = E'Warm regards,\n\n**The Metricop team**\nSurveying Equipment Metricop LLC\n30 N Gould St Ste R\nSheridan, WY 82801, USA\nteam@metricop-geo.com\nwww.metricop.com\n![Metricop|240](https://metricop-outreach.vercel.app/mail/metricop-logo-praznici.png)'
where code = 'CEST-EN';
update outreach.groups set signature = E'Srdačan pozdrav,\n\n**Metricop tim**\nMetricop d.o.o.\nKralja Stefana Prvovenčanog 6\n18000 Niš, Srbija\nteam@metricop-geo.com\nwww.metricop.rs\n![Metricop|240](https://metricop-outreach.vercel.app/mail/metricop-logo-praznici.png)'
where code = 'CEST-SR';

-- Nikola 23.12: EIN broj više ne ide u potpise (US grupe).
update outreach.groups set signature = replace(signature, E'EIN: 38-4287798\n', '') where signature like '%EIN: 38-4287798%';

-- www.metricop.com nema ispravan SSL sertifikat (ERR_SSL_VERSION_OR_CIPHER_MISMATCH, 23.12.2026), a metricop.com radi:
-- u potpisima se piše metricop.com, pa link vodi na https://metricop.com.
update outreach.groups set signature = replace(signature, 'www.metricop.com', 'metricop.com') where signature like '%www.metricop.com%';

-- Nikola 23.12: u potpisu čestitke bez mail adrese, samo sajt (mail se vidi kao pošiljalac).
update outreach.groups set signature = replace(signature, E'team@metricop-geo.com\n', '') where code in ('CEST-EN', 'CEST-SR');
