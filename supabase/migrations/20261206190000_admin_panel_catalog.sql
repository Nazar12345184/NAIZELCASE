create table if not exists public.site_admins (
    user_id uuid primary key references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);

create table if not exists public.shop_cases (
    id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    name text not null,
    theme text not null,
    accent text not null default 'green',
    mark text not null default '★',
    description text not null default '',
    price numeric(12, 2) not null check (price > 0),
    rare_boost numeric(8, 4) not null default 0 check (rare_boost between 0 and 10),
    case_image text,
    drop_pool text[],
    is_active boolean not null default true,
    sort_order integer not null default 0,
    updated_at timestamptz not null default now()
);

create table if not exists public.shop_drops (
    item_name text primary key,
    rarity text not null,
    item_value numeric(12, 2) not null check (item_value >= 0),
    weight numeric(12, 4) not null check (weight > 0),
    tier integer not null default 0 check (tier between 0 and 10),
    image_url text,
    updated_at timestamptz not null default now()
);

alter table public.site_admins enable row level security;
alter table public.shop_cases enable row level security;
alter table public.shop_drops enable row level security;
revoke all on public.site_admins, public.shop_cases, public.shop_drops from anon, authenticated;
grant all on public.site_admins, public.shop_cases, public.shop_drops to service_role;

insert into public.shop_cases (id, name, theme, accent, mark, description, price, rare_boost, case_image, drop_pool, sort_order)
values
    ('green-frontier', 'Зелений рубіж', 'FIELD SERIES', 'green', '✳', 'Хакі, польовий камуфляж і тактичний настрій.', 20, 0, null, null, 1),
    ('night-shift', 'Нічна зміна', 'AFTER HOURS', 'blue', '✦', 'Темні скіни з холодними синіми акцентами.', 25, 0.12, null, null, 2),
    ('neon-rush', 'Неонова гонка', 'NEON RUSH', 'pink', 'ϟ', 'Яскравий неон для швидких і сміливих.', 35, 0.25, null, null, 3),
    ('gold-standard', 'Золота колекція', 'GOLD STANDARD', 'gold', '★', 'Теплі золоті відтінки та преміальний стиль.', 55, 0.65, null, null, 4),
    ('cold-front', 'Крижаний імпульс', 'COLD FRONT', 'ice', '❄', 'Лід, сталь і прохолодна палітра.', 40, 0.3, null, null, 5),
    ('pixel-drop', 'Піксельний хаос', 'PIXEL DROP', 'purple', '▦', 'Аркадні кольори та піксельні візерунки.', 30, 0.2, null, null, 6),
    ('red-alert', 'Червоний код', 'RED ALERT', 'red', '◆', 'Контрастні червоні скіни з характером.', 45, 0.35, null, null, 7),
    ('secret-stash', 'Таємний арсенал', 'SECRET STASH', 'dark', '?', 'Збірка несподіваних знахідок з усіх серій.', 90, 0.9, null, null, 8),
    ('chroma-2', 'Chroma 2 Case', 'CS2 · CHROMA 2', 'gold', 'C2', 'Класичний кейс із P250 Valence, AK Elite Build та M4A1-S Hyper Beast.', 50, 0.18, 'https://community.skin.club/wp-content/uploads/2024/11/Chroma-2-Case_LR.webp', array['P250 | Валентність', 'AK-47 | Елітне спорядження', 'M4A1-S | Гіперзвір', 'AWP | Бог червів'], 9),
    ('operation-phoenix', 'Operation Phoenix Case', 'CS2 · PHOENIX', 'red', 'PH', 'Кейс операції «Фенікс» із USP-S Guardian, AK Redline та AWP Asiimov.', 75, 0.24, 'https://skin.club/community/wp-content/uploads/2024/11/Operation-Phoenix-Weapon-Case_LR.webp', array['USP-S | Страж', 'AK-47 | Червона лінія', 'AWP | Азімов'], 10)
on conflict (id) do nothing;

insert into public.shop_drops (item_name, rarity, item_value, weight, tier)
values
    ('MP9 | Гора Фудзі', 'Mil-Spec', 25, 30, 0),
    ('P250 | Валентність', 'Mil-Spec', 45, 22, 0),
    ('AK-47 | Елітне спорядження', 'Restricted', 180, 15, 1),
    ('AWP | Фобос', 'Classified', 250, 10, 2),
    ('USP-S | Неонуар', 'Covert', 900, 5, 3),
    ('★ Ніж-боуї | Градієнт', 'Рідкісний спеціальний предмет', 35000, 1, 5),
    ('Glock-18 | Місячне сяйво', 'Mil-Spec', 55, 6, 0),
    ('AWP | Азімов', 'Covert', 6500, 1, 4),
    ('M4A1-S | Дециматор', 'Classified', 420, 4, 2),
    ('Galil AR | Хроматична аберація', 'Classified', 160, 2, 2),
    ('M4A4 | Неонуар', 'Covert', 1800, 1, 3),
    ('M4A1-S | Гіперзвір', 'Covert', 4200, 1, 4),
    ('AK-47 | Червона лінія', 'Classified', 700, 2, 2),
    ('AWP | Бог червів', 'Restricted', 90, 5, 1),
    ('USP-S | Страж', 'Restricted', 75, 14, 1)
on conflict (item_name) do nothing;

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
    select price into v_price from public.shop_cases where id = p_case_id and is_active for update;
    if v_price is null then raise exception 'Unknown or inactive case.' using errcode = '22023'; end if;

    if v_promo_code is not null then
        select discount_percent into v_discount from public.case_promotions
        where code = v_promo_code and promo_type = 'case_discount' and is_active
          and (expires_at is null or expires_at > now()) for update;
        if not found then raise exception 'Invalid or expired case promo code.' using errcode = '22023'; end if;
        if exists (select 1 from public.case_promo_redemptions where user_id = p_user_id and promo_code = v_promo_code) then
            raise exception 'Promo code already used.' using errcode = '22023';
        end if;
    end if;

    v_final_price := round(v_price * (100 - v_discount) / 100.0, 2);
    update public.user_balances set balance = balance - v_final_price
    where user_id = p_user_id and balance >= v_final_price returning balance into v_balance;
    if v_balance is null then raise exception 'Insufficient balance.' using errcode = 'P0001'; end if;

    insert into public.case_inventory (user_id, item_name, rarity, item_value, source_case)
    values (p_user_id, p_item_name, p_rarity, p_item_value, p_case_id) returning id into v_item_id;
    if v_promo_code is not null then
        insert into public.case_promo_redemptions (user_id, promo_code) values (p_user_id, v_promo_code);
    end if;
    return jsonb_build_object('balance', v_balance, 'item_id', v_item_id, 'price', v_price,
        'final_price', v_final_price, 'discount_percent', v_discount);
end;
$$;

revoke all on function public.purchase_case(uuid, text, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.purchase_case(uuid, text, text, text, numeric, text) to service_role;

create or replace function public.admin_adjust_balance(p_user_id uuid, p_delta numeric)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare v_balance numeric(12, 2);
begin
    insert into public.user_balances (user_id, balance) values (p_user_id, p_delta)
    on conflict (user_id) do update set balance = public.user_balances.balance + excluded.balance
    where public.user_balances.balance + excluded.balance >= 0
    returning balance into v_balance;
    if v_balance is null then raise exception 'Balance cannot be negative.' using errcode = '22023'; end if;
    return v_balance;
end;
$$;
revoke all on function public.admin_adjust_balance(uuid, numeric) from public, anon, authenticated;
grant execute on function public.admin_adjust_balance(uuid, numeric) to service_role;

create or replace function public.admin_replace_shop_catalog(p_cases jsonb, p_drops jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
    delete from public.shop_cases where true;
    insert into public.shop_cases (id, name, theme, accent, mark, description, price, rare_boost, case_image, drop_pool, is_active, sort_order)
    select id, name, theme, accent, mark, description, price, rare_boost, case_image, drop_pool, is_active, sort_order
    from jsonb_to_recordset(coalesce(p_cases, '[]'::jsonb)) as x(
        id text, name text, theme text, accent text, mark text, description text,
        price numeric, rare_boost numeric, case_image text, drop_pool text[], is_active boolean, sort_order integer
    );

    delete from public.shop_drops where true;
    insert into public.shop_drops (item_name, rarity, item_value, weight, tier, image_url)
    select item_name, rarity, item_value, weight, tier, image_url
    from jsonb_to_recordset(coalesce(p_drops, '[]'::jsonb)) as x(
        item_name text, rarity text, item_value numeric, weight numeric, tier integer, image_url text
    );
end;
$$;
revoke all on function public.admin_replace_shop_catalog(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.admin_replace_shop_catalog(jsonb, jsonb) to service_role;
