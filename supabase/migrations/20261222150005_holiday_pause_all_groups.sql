-- Praznična pauza 2026/27 (Nikola 22.12.2026): od 23.12. nijedna grupa ne šalje (ni follow-up), odgovori se i dalje proveravaju.
-- SAD grupe (zona America/*) nastavljaju u ponedeljak 4.1.2027,
-- Srbija i Švedska u ponedeljak 11.1.2027 (posle pravoslavnog Božića 7.1. i Trettondagen 6.1.).
update outreach.groups
set pause_from = date '2026-12-23',
    pause_to = case when coalesce(timezone, '') like 'America/%' then date '2027-01-03' else date '2027-01-10' end;
