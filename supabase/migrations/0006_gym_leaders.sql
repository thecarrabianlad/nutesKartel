-- ════════════════════════════════════════════════════════════════
--  Nutes Kartel · golems become gym leaders
--  Each region's boss is now an original gym leader. Run once in the
--  SQL Editor (after 0004_content.sql and seed.sql). Badge names and
--  everyone's progress stay the same.
-- ════════════════════════════════════════════════════════════════

update public.subjects set boss = 'Leader Ampra', updated_at = now() where id = 'phy';
update public.subjects set boss = 'Leader Integra', updated_at = now() where id = 'mat';
update public.subjects set boss = 'Leader Markus', updated_at = now() where id = 'web';
update public.subjects set boss = 'Leader Loopa', updated_at = now() where id = 'py';
update public.subjects set boss = 'Leader Fern', updated_at = now() where id = 'evs';
update public.subjects set boss = 'Leader Logica', updated_at = now() where id = 'dd';
