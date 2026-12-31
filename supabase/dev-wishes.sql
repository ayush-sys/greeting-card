begin;

create table if not exists public.dev_greeting_wishes (
  card_slug text not null check (card_slug = 'anniversary'),
  request_id uuid not null,
  message text not null check (char_length(message) between 1 and 1000 and message ~ '[^[:space:]]'),
  created_at timestamptz not null default clock_timestamp(),
  primary key (card_slug, request_id)
);
create index if not exists dev_wishes_recent
  on public.dev_greeting_wishes (card_slug, created_at desc);
alter table public.dev_greeting_wishes enable row level security;
revoke all on public.dev_greeting_wishes from public, anon, authenticated;

-- Only this function can write with a publishable key. Never return row contents.
create or replace function public.save_dev_wish(p_slug text, p_request uuid, p_message text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  previous text;
  submitted timestamptz;
begin
  if p_slug is null or p_slug <> 'anniversary' or p_request is null
     or p_message is null or char_length(p_message) not between 1 and 1000
     or p_message !~ '[^[:space:]]' then
    return 'invalid';
  end if;

  -- Serialize per card so simultaneous requests cannot bypass the quota.
  perform pg_advisory_xact_lock(47291, hashtext(p_slug));
  select message into previous from public.dev_greeting_wishes
    where card_slug = p_slug and request_id = p_request;
  if found then
    return case when previous = p_message then 'saved' else 'invalid' end;
  end if;
  submitted := clock_timestamp();
  if exists (select from public.dev_greeting_wishes where card_slug = p_slug
             and created_at > submitted - interval '30 seconds')
     or (select count(*) from public.dev_greeting_wishes where card_slug = p_slug
         and created_at >= date_trunc('day', submitted, 'UTC')) >= 20 then
    return 'limited';
  end if;

  insert into public.dev_greeting_wishes(card_slug, request_id, message)
    values (p_slug, p_request, p_message);
  return 'saved';
end;
$$;
revoke all on function public.save_dev_wish(text,uuid,text) from public, anon, authenticated;
grant execute on function public.save_dev_wish(text,uuid,text) to anon;
commit;
