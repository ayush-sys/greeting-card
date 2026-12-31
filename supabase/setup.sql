begin;

create table if not exists public.greeting_cards (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  config jsonb not null check (jsonb_typeof(config) = 'object'),
  published boolean not null default false
);

create table if not exists public.greeting_wishes (
  card_slug text not null references public.greeting_cards(slug),
  request_id uuid not null,
  message text not null check (char_length(trim(message)) between 1 and 1000),
  created_at timestamptz not null default now(),
  email_status text not null check (email_status in ('disabled','sending','accepted','failed')),
  attempted_at timestamptz,
  provider_id text,
  primary key (card_slug, request_id)
);
create index if not exists greeting_wishes_recent on public.greeting_wishes(card_slug,created_at desc);

alter table public.greeting_cards enable row level security;
alter table public.greeting_wishes enable row level security;
revoke all on public.greeting_cards, public.greeting_wishes from public, anon, authenticated;
grant select, insert, update on public.greeting_cards, public.greeting_wishes to service_role;

-- Serialize submissions for one card so concurrent requests cannot bypass the quota.
create or replace function public.reserve_greeting_wish(
  p_slug text, p_request uuid, p_message text, p_email boolean
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  prior public.greeting_wishes%rowtype;
  midnight timestamptz := date_trunc('day', now(), 'UTC');
begin
  perform 1 from public.greeting_cards where slug = p_slug and published
    and jsonb_typeof(config #> '{countdown,wish}') = 'object' for update;
  if not found or p_message is null or char_length(trim(p_message)) not between 1 and 1000 then
    return 'invalid';
  end if;

  select * into prior from public.greeting_wishes where card_slug=p_slug and request_id=p_request;
  if found then
    if prior.message <> p_message then return 'invalid'; end if;
    if prior.email_status='accepted' then return 'accepted'; end if;
    if not p_email or prior.email_status='disabled' then return 'saved'; end if;
    -- Limit retries to the provider's idempotency window.
    if prior.created_at < now() - interval '23 hours' then return 'expired'; end if;
    if prior.attempted_at > now() - interval '30 seconds' then return 'retry'; end if;
    update public.greeting_wishes set email_status='sending', attempted_at=now()
      where card_slug=p_slug and request_id=p_request;
    return 'send';
  end if;

  if exists (select 1 from public.greeting_wishes where card_slug=p_slug
      and created_at > now() - interval '30 seconds')
    or (select count(*) from public.greeting_wishes where card_slug=p_slug and created_at>=midnight)>=20
  then return 'limited'; end if;

  insert into public.greeting_wishes(card_slug,request_id,message,email_status,attempted_at)
  values(p_slug,p_request,p_message,case when p_email then 'sending' else 'disabled' end,
    case when p_email then now() end);
  return case when p_email then 'send' else 'saved' end;
end;
$$;
revoke all on function public.reserve_greeting_wish(text,uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.reserve_greeting_wish(text,uuid,text,boolean) to service_role;
commit;
