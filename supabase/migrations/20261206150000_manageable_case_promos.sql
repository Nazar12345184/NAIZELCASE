create table if not exists public.case_promotions (
    code text primary key check (code = upper(trim(code)) and length(code) between 3 and 24),
    discount_percent integer not null check (discount_percent between 1 and 90),
    is_active boolean not null default true,
    expires_at timestamptz,
    created_at timestamptz not null default now()
);

alter table public.case_promotions enable row level security;
revoke all on table public.case_promotions from anon, authenticated;
grant all on table public.case_promotions to service_role;

insert into public.case_promotions (code, discount_percent)
values ('NA1ZEL10', 10), ('CS2START20', 20)
on conflict (code) do nothing;

create or replace function public.purchase_case(
    p_user_id uuid,
    p_case_id text,
    p_item_name text,
    p_rarity text,
    p_item_value numeric,
    p_promo_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_price numeric(12, 2);
    v_final_price numeric(12, 2);
    v_balance numeric(12, 2);
    v_item_id uuid;
    v_promo_code text := nullif(upper(trim(coalesce(p_promo_code, ''))), '');
    v_discount integer := 0;
begin
    v_price := case p_case_id
        when 'green-frontier' then 2.00
        when 'night-shift' then 2.50
        when 'neon-rush' then 3.50
        when 'gold-standard' then 5.50
        when 'cold-front' then 4.00
        when 'pixel-drop' then 3.00
        when 'red-alert' then 4.00
        when 'secret-stash' then 7.00
        when 'chroma-2' then 5.00
        when 'operation-phoenix' then 6.50
        else null
    end;

    if v_price is null then
        raise exception 'Unknown case.' using errcode = '22023';
    end if;

    if v_promo_code is not null then
        select discount_percent into v_discount
        from public.case_promotions
        where code = v_promo_code
            and is_active
            and (expires_at is null or expires_at > now())
        for update;
        if not found then
            raise exception 'Invalid or expired promo code.' using errcode = '22023';
        end if;
        if exists (
            select 1 from public.case_promo_redemptions
            where user_id = p_user_id and promo_code = v_promo_code
        ) then
            raise exception 'Promo code already used.' using errcode = '22023';
        end if;
    end if;

    v_final_price := round(v_price * (100 - v_discount) / 100.0, 2);
    update public.user_balances
    set balance = balance - v_final_price
    where user_id = p_user_id and balance >= v_final_price
    returning balance into v_balance;

    if v_balance is null then
        raise exception 'Insufficient balance.' using errcode = 'P0001';
    end if;

    insert into public.case_inventory (user_id, item_name, rarity, item_value, source_case)
    values (p_user_id, p_item_name, p_rarity, p_item_value, p_case_id)
    returning id into v_item_id;

    if v_promo_code is not null then
        insert into public.case_promo_redemptions (user_id, promo_code)
        values (p_user_id, v_promo_code);
    end if;

    return jsonb_build_object(
        'balance', v_balance,
        'item_id', v_item_id,
        'price', v_price,
        'final_price', v_final_price,
        'discount_percent', v_discount
    );
end;
$$;

revoke all on function public.purchase_case(uuid, text, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.purchase_case(uuid, text, text, text, numeric, text) to service_role;
