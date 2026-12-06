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
        when 'green-frontier' then 20.00
        when 'night-shift' then 25.00
        when 'neon-rush' then 35.00
        when 'gold-standard' then 55.00
        when 'cold-front' then 40.00
        when 'pixel-drop' then 30.00
        when 'red-alert' then 45.00
        when 'secret-stash' then 90.00
        when 'chroma-2' then 50.00
        when 'operation-phoenix' then 75.00
        else null
    end;

    if v_price is null then
        raise exception 'Unknown case.' using errcode = '22023';
    end if;

    if v_promo_code is not null then
        select discount_percent into v_discount
        from public.case_promotions
        where code = v_promo_code
            and promo_type = 'case_discount'
            and is_active
            and (expires_at is null or expires_at > now())
        for update;
        if not found then
            raise exception 'Invalid or expired case promo code.' using errcode = '22023';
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
