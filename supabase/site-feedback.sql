begin;

create table if not exists public.site_feedback (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('bug', 'suggestion')),
  message text not null check (char_length(message) between 1 and 1500 and message ~ '[^[:space:]]'),
  page text not null check (char_length(page) <= 200 and page ~ '^/[a-zA-Z0-9/-]*$'),
  language text not null check (language in ('en', 'zh-CN', 'zh-TW', 'yue', 'es')),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists site_feedback_status_created_idx on public.site_feedback(status, created_at desc);
alter table public.site_feedback enable row level security;
revoke all on public.site_feedback from public, anon, authenticated, service_role;
grant insert on public.site_feedback to service_role;
-- Only the server may read feedback and update its processing status.
grant select (id, kind, message, page, language, status, created_at) on public.site_feedback to service_role;
grant update (status) on public.site_feedback to service_role;

commit;
