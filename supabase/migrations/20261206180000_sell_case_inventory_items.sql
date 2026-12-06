create or replace function public.sell_case_item(
    p_user_id uuid,
    p_item_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_item public.case_inventory%rowtype;
    v_balance numeric(12, 2);
begin
    select * into v_item
    from public.case_inventory
    where id = p_item_id and user_id = p_user_id
    for update;

    if not found then
        raise exception 'Inventory item not found.' using errcode = 'P0002';
    end if;

    delete from public.case_inventory
    where id = p_item_id and user_id = p_user_id;

    insert into public.user_balances (user_id, balance)
    values (p_user_id, v_item.item_value)
    on conflict (user_id) do update
        set balance = public.user_balances.balance + excluded.balance
    returning balance into v_balance;

    return jsonb_build_object(
        'balance', v_balance,
        'sold_value', v_item.item_value,
        'item_id', v_item.id
    );
end;
$$;

revoke all on function public.sell_case_item(uuid, uuid) from public, anon, authenticated;
grant execute on function public.sell_case_item(uuid, uuid) to service_role;
