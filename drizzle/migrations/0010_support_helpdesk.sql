create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references auth.users(id) on delete set null,
  requester_name text,
  requester_email text not null,
  subject text not null,
  status text not null default 'open' check (status in ('open','pending','closed')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  direction text not null check (direction in ('inbound','outbound')),
  sender_email text not null,
  recipient_email text not null,
  body text not null,
  provider_message_id text,
  created_at timestamptz not null default now()
);

grant select, insert on public.support_tickets to authenticated;
grant all on public.support_tickets to service_role;
grant select, insert on public.support_messages to authenticated;
grant all on public.support_messages to service_role;

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

create policy "customers read own tickets" on public.support_tickets
for select using (auth.uid() = business_id);
create policy "customers create own tickets" on public.support_tickets
for insert with check (auth.uid() = business_id);
create policy "customers read own ticket messages" on public.support_messages
for select using (exists (
  select 1 from public.support_tickets t where t.id = ticket_id and t.business_id = auth.uid()
));
create policy "customers create inbound messages" on public.support_messages
for insert with check (
  direction = 'inbound' and exists (
    select 1 from public.support_tickets t where t.id = ticket_id and t.business_id = auth.uid()
  )
);

create index if not exists support_tickets_business_idx on public.support_tickets(business_id, created_at desc);
create index if not exists support_messages_ticket_idx on public.support_messages(ticket_id, created_at);