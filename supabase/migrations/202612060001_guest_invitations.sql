create table if not exists public.guest_invitations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 100),
  email text not null check (char_length(email) <= 254),
  phone text check (phone is null or char_length(phone) <= 30),
  invitation_token text not null unique check (invitation_token ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  checked_in_at timestamptz
);

alter table public.guest_invitations enable row level security;
revoke all on public.guest_invitations from anon, authenticated;
grant all on public.guest_invitations to service_role;

create or replace function public.check_in_invitation(scanned_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  guest_row public.guest_invitations%rowtype;
  v_checked_in_at timestamptz;
begin
  select * into guest_row from public.guest_invitations where invitation_token = scanned_token for update;

  if not found then
    return jsonb_build_object('status', 'invalid');
  end if;

  if guest_row.checked_in_at is not null then
    return jsonb_build_object('status', 'already_checked_in', 'guestName', guest_row.full_name, 'checkedInAt', guest_row.checked_in_at);
  end if;

  update public.guest_invitations set checked_in_at = now() where id = guest_row.id returning checked_in_at into v_checked_in_at;

  return jsonb_build_object('status', 'checked_in', 'guestName', guest_row.full_name, 'checkedInAt', v_checked_in_at);
end;
$$;

revoke all on function public.check_in_invitation(text) from public, anon, authenticated;
grant execute on function public.check_in_invitation(text) to service_role;
