create table if not exists public.case_inventory (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    item_name text not null,
    rarity text not null,
    item_value numeric(12, 2) not null check (item_value >= 0),
    source_case text not null,
    created_at timestamptz not null default now()
);

create index if not exists case_inventory_user_created_idx
    on public.case_inventory (user_id, created_at desc);

alter table public.case_inventory enable row level security;
revoke all on table public.case_inventory from anon, authenticated;
grant select on table public.case_inventory to authenticated;
grant all on table public.case_inventory to service_role;

create policy "Users can view their own case inventory"
    on public.case_inventory
    for select
    to authenticated
    using (auth.uid() = user_id);

create or replace function public.purchase_case(
    p_user_id uuid,
    p_case_id text,
    p_item_name text,
    p_rarity text,
    p_item_value numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_price numeric(12, 2);
    v_balance numeric(12, 2);
    v_item_id uuid;
begin
    v_price := case p_case_id
        when 'green-frontier' then 0.50
        when 'night-shift' then 0.75
        when 'neon-rush' then 1.00
        when 'gold-standard' then 1.50
        when 'cold-front' then 1.25
        when 'pixel-drop' then 0.90
        when 'red-alert' then 1.10
        when 'secret-stash' then 2.00
        else null
    end;

    if v_price is null then
        raise exception 'Unknown case.' using errcode = '22023';
    end if;

    update public.user_balances
    set balance = balance - v_price
    where user_id = p_user_id and balance >= v_price
    returning balance into v_balance;

    if v_balance is null then
        raise exception 'Insufficient balance.' using errcode = 'P0001';
    end if;

    insert into public.case_inventory (user_id, item_name, rarity, item_value, source_case)
    values (p_user_id, p_item_name, p_rarity, p_item_value, p_case_id)
    returning id into v_item_id;

    return jsonb_build_object('balance', v_balance, 'item_id', v_item_id, 'price', v_price);
end;
$$;

create or replace function public.upgrade_case_item(
    p_user_id uuid,
    p_item_id uuid,
    p_success boolean,
    p_target_name text,
    p_target_rarity text,
    p_target_value numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_source public.case_inventory%rowtype;
    v_new_id uuid;
begin
    select * into v_source
    from public.case_inventory
    where id = p_item_id and user_id = p_user_id
    for update;

    if not found then
        raise exception 'Inventory item not found.' using errcode = 'P0002';
    end if;

    delete from public.case_inventory where id = p_item_id;

    if p_success then
        insert into public.case_inventory (user_id, item_name, rarity, item_value, source_case)
        values (p_user_id, p_target_name, p_target_rarity, p_target_value, 'upgrader')
        returning id into v_new_id;
    end if;

    return jsonb_build_object(
        'success', p_success,
        'item_id', v_new_id,
        'source_name', v_source.item_name
    );
end;
$$;

revoke all on function public.purchase_case(uuid, text, text, text, numeric) from public, anon, authenticated;
grant execute on function public.purchase_case(uuid, text, text, text, numeric) to service_role;
revoke all on function public.upgrade_case_item(uuid, uuid, boolean, text, text, numeric) from public, anon, authenticated;
grant execute on function public.upgrade_case_item(uuid, uuid, boolean, text, text, numeric) to service_role;
