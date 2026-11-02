-- Boîte email interne AlloClient : accès exclusivement par les fonctions serveur requireSuperAdmin.
create table if not exists public.admin_emails (
  id uuid primary key default gen_random_uuid(),
  provider_email_id text unique,
  idempotency_key text unique,
  direction text not null check (direction in ('inbound','outbound')),
  sender_address text not null,
  recipient_addresses text[] not null default '{}',
  subject text not null default '',
  body_text text not null default '',
  message_id text,
  reply_to_email_id uuid references public.admin_emails(id) on delete set null,
  attachments jsonb not null default '[]'::jsonb,
  send_status text not null default 'received' check (send_status in ('received','sent','failed')),
  is_read boolean not null default false,
  is_archived boolean not null default false,
  notification_sent_at timestamptz,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.admin_emails enable row level security;
-- Pas de policy anon/authenticated : même un utilisateur connecté ne peut pas lire cette boîte.
revoke all on table public.admin_emails from anon, authenticated;
create index if not exists admin_emails_received_at_idx on public.admin_emails(received_at desc);
create index if not exists admin_emails_inbox_idx on public.admin_emails(direction, is_archived, is_read, received_at desc);
create index if not exists admin_emails_reply_idx on public.admin_emails(reply_to_email_id);
