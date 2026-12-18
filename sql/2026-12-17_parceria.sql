-- Status "parceria" + tabela de parceiras (repasse de leads)
-- 1) Se houver CHECK de status em leads, recria incluindo 'parceria'
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.leads'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%status%'
  loop
    execute format('alter table public.leads drop constraint %I', c.conname);
    alter table public.leads add constraint leads_status_check
      check (status in ('novo','contatado','negociando','fechado','perdido','parceria'));
  end loop;
end $$;

-- 2) Parceiras
create table if not exists public.parceiras (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefone text not null,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid()
);
alter table public.parceiras enable row level security;
drop policy if exists "parceiras_autenticados" on public.parceiras;
create policy "parceiras_autenticados" on public.parceiras
  for all to authenticated using (true) with check (true);
