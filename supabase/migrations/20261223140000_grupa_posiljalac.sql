-- Pošiljalac po grupi: grupa može da šalje sa potvrđenog Gmail alijasa (Send mail as) i pod svojim imenom.
-- Prazno = adresa i ime iz mailboxa, kao do sada.
alter table outreach.groups add column if not exists from_email text;
alter table outreach.groups add column if not exists from_name text;

-- Praznična čestitka ide kao tim, sa alijasa team@metricop-geo.com.
update outreach.groups set from_email = 'team@metricop-geo.com', from_name = 'Metricop Team' where code = 'CEST-EN';
update outreach.groups set from_email = 'team@metricop-geo.com', from_name = 'Metricop tim' where code = 'CEST-SR';
