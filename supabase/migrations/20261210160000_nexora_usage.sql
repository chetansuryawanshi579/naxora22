create table if not exists public.nexora_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preview_messages integer not null default 0 check (preview_messages >= 0),
  daily_date date,
  daily_messages integer not null default 0 check (daily_messages >= 0),
  updated_at timestamptz not null default now()
);

alter table public.nexora_usage enable row level security;
revoke all on table public.nexora_usage from anon, authenticated;

create or replace function public.get_nexora_usage()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_preview boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  v_today date := timezone('utc', now())::date;
  v_usage public.nexora_usage%rowtype;
  v_used integer;
  v_limit integer;
  v_tier text;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  insert into public.nexora_usage (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  select * into v_usage
  from public.nexora_usage
  where user_id = v_user_id;

  if v_is_preview then
    v_tier := 'preview';
    v_limit := 50;
    v_used := v_usage.preview_messages;
  else
    v_tier := 'free';
    v_limit := 10;
    v_used := case when v_usage.daily_date = v_today then v_usage.daily_messages else 0 end;
  end if;

  return jsonb_build_object(
    'allowed', v_used < v_limit,
    'tier', v_tier,
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(v_limit - v_used, 0),
    'code', case when v_used >= v_limit and v_is_preview then 'PREVIEW_LIMIT'
                 when v_used >= v_limit then 'DAILY_LIMIT' else null end
  );
end;
$$;

create or replace function public.consume_nexora_message()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_preview boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  v_today date := timezone('utc', now())::date;
  v_usage public.nexora_usage%rowtype;
  v_used integer;
  v_limit integer;
  v_tier text;
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  insert into public.nexora_usage (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  select * into v_usage
  from public.nexora_usage
  where user_id = v_user_id
  for update;

  if v_is_preview then
    v_tier := 'preview';
    v_limit := 50;
    v_used := v_usage.preview_messages;
    if v_used >= v_limit then
      return jsonb_build_object('allowed', false, 'tier', v_tier, 'used', v_used, 'limit', v_limit, 'remaining', 0, 'code', 'PREVIEW_LIMIT');
    end if;
    update public.nexora_usage
    set preview_messages = preview_messages + 1, updated_at = now()
    where user_id = v_user_id
    returning preview_messages into v_used;
  else
    v_tier := 'free';
    v_limit := 10;
    v_used := case when v_usage.daily_date = v_today then v_usage.daily_messages else 0 end;
    if v_used >= v_limit then
      return jsonb_build_object('allowed', false, 'tier', v_tier, 'used', v_used, 'limit', v_limit, 'remaining', 0, 'code', 'DAILY_LIMIT');
    end if;
    update public.nexora_usage
    set daily_date = v_today,
        daily_messages = v_used + 1,
        updated_at = now()
    where user_id = v_user_id
    returning daily_messages into v_used;
  end if;

  return jsonb_build_object(
    'allowed', true,
    'tier', v_tier,
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(v_limit - v_used, 0),
    'code', null
  );
end;
$$;

revoke all on function public.get_nexora_usage() from public, anon;
revoke all on function public.consume_nexora_message() from public, anon;
grant execute on function public.get_nexora_usage() to authenticated;
grant execute on function public.consume_nexora_message() to authenticated;
