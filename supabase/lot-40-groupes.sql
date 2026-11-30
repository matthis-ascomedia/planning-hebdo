-- Lot 40 : groupes de tâches (un travail suivi sur plusieurs séances, au fil des jours et des semaines).
-- Un groupe appartient à un projet ; ses séances sont des tâches ordinaires (tasks.task_group_id).
-- Tant que closed_at est vide, le groupe est ouvert (il vivra dans le sas à partir du Lot 41).
-- « task_group_id » et non « group_id » : le code appelle déjà « group » les conteneurs client du planning (group_rank).
-- À exécuter UNE fois dans Supabase > SQL Editor, AVANT de déployer la version applicative du Lot 40.
-- Idempotent : peut être relancé sans risque. Les tâches existantes ne changent pas (task_group_id vide).

-- 1. Groupes
create table if not exists public.task_groups (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists task_groups_project_id_idx on public.task_groups(project_id);

-- 2. Rattachement des séances (supprimer un groupe détache ses tâches, sans les supprimer)
alter table public.tasks add column if not exists task_group_id uuid references public.task_groups(id) on delete set null;
create index if not exists tasks_task_group_id_idx on public.tasks(task_group_id) where task_group_id is not null;

-- 3. RLS (même modèle que les autres tables : réservé aux utilisateurs connectés)
alter table public.task_groups enable row level security;
revoke all on public.task_groups from anon;
grant select, insert, update, delete on public.task_groups to authenticated;

drop policy if exists "task_groups_all_authenticated" on public.task_groups;
create policy "task_groups_all_authenticated" on public.task_groups
  for all to authenticated using (true) with check (true);

-- Recharge le schéma de l'API (sinon : « Could not find the 'task_group_id' column … in the schema cache »).
notify pgrst, 'reload schema';

-- Contrôle : doit renvoyer 2 lignes (task_groups.closed_at et tasks.task_group_id).
--   select table_name, column_name from information_schema.columns
--   where table_schema = 'public' and ((table_name = 'task_groups' and column_name = 'closed_at') or (table_name = 'tasks' and column_name = 'task_group_id'));
