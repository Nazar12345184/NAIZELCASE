create or replace function public.admin_adjust_balance(p_user_id uuid, p_delta numeric)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
    v_balance numeric(12, 2);
begin
    if p_user_id is null or p_delta is null or p_delta = 0 then
        raise exception 'A user and a non-zero balance adjustment are required.' using errcode = '22023';
    end if;

    -- Create a zero balance first so a negative adjustment never attempts to
    -- insert a negative balance and violate the table check constraint.
    insert into public.user_balances (user_id, balance)
    values (p_user_id, 0)
    on conflict (user_id) do nothing;

    update public.user_balances
    set balance = balance + p_delta
    where user_id = p_user_id
      and balance + p_delta >= 0
    returning balance into v_balance;

    if v_balance is null then
        raise exception 'Balance cannot be negative.' using errcode = '22023';
    end if;

    return v_balance;
end;
$$;

revoke all on function public.admin_adjust_balance(uuid, numeric) from public, anon, authenticated;
grant execute on function public.admin_adjust_balance(uuid, numeric) to service_role;
