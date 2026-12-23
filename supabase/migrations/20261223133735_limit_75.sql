-- Nikola 23.12.2026: praznična čestitka (142 mejla) za dva dana, pa dnevni limit mailboxa do 75.
-- Gornja granica u kodu (HARD_DAILY_CAP) je takođe 75. Posle čestitke nikola@ se vraća na 20/40.
alter table outreach.mailboxes drop constraint mailboxes_daily_limit_new_check;
alter table outreach.mailboxes drop constraint mailboxes_daily_limit_total_check;
alter table outreach.mailboxes add constraint mailboxes_daily_limit_new_check check (daily_limit_new between 0 and 75);
alter table outreach.mailboxes add constraint mailboxes_daily_limit_total_check check (daily_limit_total between 0 and 75);
update outreach.mailboxes set daily_limit_new = 75, daily_limit_total = 75 where email = 'nikola@metricop-geo.com';
