-- Lot 38 : zone « Cette semaine » (tâches prévues sur la semaine, sans jour précis).
-- Une telle tâche a day_of_week = 'Semaine' : elle est planifiée, mais n'est dans aucune colonne de jour ni dans le sas.
-- À exécuter UNE fois dans Supabase > SQL Editor, AVANT de déployer la version applicative du Lot 38.
-- Idempotent : peut être relancé sans risque. Les tâches existantes ne changent pas (NULL = sas, jours inchangés).

alter table public.tasks drop constraint if exists tasks_day_of_week_check;
alter table public.tasks add constraint tasks_day_of_week_check
  check (day_of_week in ('Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Semaine'));

-- Recharge le schéma de l'API.
notify pgrst, 'reload schema';

-- Contrôle : la définition doit citer 'Semaine'.
--   select pg_get_constraintdef(oid) from pg_constraint where conname = 'tasks_day_of_week_check';
