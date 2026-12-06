import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createHmac } from "node:crypto";

const supabaseUrl = Deno.env.get("SUPABASE_URL")?.replace(/\/+$/, "") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const steamOpenIdUrl = "https://steamcommunity.com/openid/login";
const openIdNamespace = "http://specs.openid.net/auth/2.0";

type ShopCase = {
    id: string;
    name: string;
    theme: string;
    accent: string;
    mark: string;
    description: string;
    price: number;
    rareBoost: number;
    caseImage: string | null;
    dropPool: string[] | null;
    isActive: boolean;
    sortOrder: number;
};

type ShopDrop = {
    item: string;
    rarity: string;
    value: number;
    weight: number;
    tier: number;
    imageUrl: string | null;
};

const loadShopCatalog = async (admin: ReturnType<typeof getAdminClient>) => {
    const [{ data: caseRows, error: caseError }, { data: dropRows, error: dropError }] = await Promise.all([
        admin.from("shop_cases").select("*").eq("is_active", true).order("sort_order").order("name"),
        admin.from("shop_drops").select("*").order("item_name")
    ]);
    if (caseError) throw caseError;
    if (dropError) throw dropError;
    const cases: ShopCase[] = (caseRows ?? []).map((row) => ({
        id: row.id, name: row.name, theme: row.theme, accent: row.accent, mark: row.mark,
        description: row.description, price: Number(row.price), rareBoost: Number(row.rare_boost),
        caseImage: row.case_image, dropPool: row.drop_pool, isActive: row.is_active, sortOrder: row.sort_order
    }));
    const drops: ShopDrop[] = (dropRows ?? []).map((row) => ({
        item: row.item_name, rarity: row.rarity, value: Number(row.item_value),
        weight: Number(row.weight), tier: Number(row.tier), imageUrl: row.image_url
    }));
    return { cases, drops };
};

const secureRandom = () => {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    return value[0] / 0x100000000;
};

const chooseCaseDrop = (caseData: ShopCase, drops: ShopDrop[]) => {
    const pool = caseData.dropPool?.length
        ? drops.filter((drop) => caseData.dropPool?.includes(drop.item))
        : drops;
    if (!pool.length) throw new Error("Case has no available drop items.");
    const weightedDrops = pool.map((drop) => ({
        ...drop,
        adjustedWeight: drop.weight * (1 + caseData.rareBoost * drop.tier)
    }));
    const totalWeight = weightedDrops.reduce((total, drop) => total + drop.adjustedWeight, 0);
    const roll = secureRandom() * totalWeight;
    let cursor = 0;
    const selected = weightedDrops.find((drop) => (cursor += drop.adjustedWeight) > roll) ?? weightedDrops[0];
    return { ...selected, chance: selected.adjustedWeight / totalWeight * 100 };
};

type SteamFlowState = {
    state: string;
    flow: "login" | "link";
    user_id: string | null;
    site_origin: string;
    expires_at: string;
};

class AuthFlowError extends Error {
    code: string;

    constructor(code: string, message: string) {
        super(message);
        this.code = code;
    }
}

const jsonResponse = (body: unknown, status: number, origin?: string) => {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (origin) {
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type");
        headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        headers.set("Vary", "Origin");
    }
    return new Response(JSON.stringify(body), { status, headers });
};

const getAllowedOrigins = () =>
    (Deno.env.get("SITE_URLS") ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
        .map((value) => new URL(value).origin);

const getAllowedOrigin = (value: string | null) => {
    if (!value) {
        throw new AuthFlowError("invalid_site", "The site address is missing.");
    }

    const origin = new URL(value).origin;
    if (!getAllowedOrigins().includes(origin)) {
        throw new AuthFlowError("invalid_site", "This site address is not allowed.");
    }
    return origin;
};

const getAdminClient = () => {
    if (!supabaseUrl || !serviceRoleKey) {
        throw new Error("Supabase server credentials are not configured.");
    }

    return createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
    });
};

const isSiteAdmin = async (admin: ReturnType<typeof getAdminClient>, userId: string) => {
    const { data, error } = await admin.from("site_admins").select("user_id").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return Boolean(data);
};

const hmacMd5 = (message: string, secret: string) => {
    return createHmac("md5", secret).update(message, "utf8").digest("hex");
};

const randomState = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
};

const getSteamProfileValue = (xml: string, tag: string) => {
    const pattern = new RegExp(
        `<${tag}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))\\s*</${tag}>`
    );
    const match = pattern.exec(xml);
    return (match?.[1] ?? match?.[2] ?? "").trim() || null;
};

const getSteamAvatarUrl = (value: string | null) => {
    if (!value) {
        return null;
    }

    try {
        const url = new URL(value);
        return url.protocol === "https:" && url.hostname.endsWith(".steamstatic.com")
            ? url.toString()
            : null;
    } catch {
        return null;
    }
};

const fetchSteamProfile = async (steamId: string) => {
    const profileUrl = `https://steamcommunity.com/profiles/${steamId}/?xml=1`;
    const response = await fetch(profileUrl, { headers: { Accept: "application/xml" } });
    if (!response.ok) {
        throw new Error(`Steam profile request failed with status ${response.status}.`);
    }

    const xml = await response.text();
    if (!xml.includes("<profile>")) {
        return { persona_name: null, avatar_url: null };
    }

    return {
        persona_name: getSteamProfileValue(xml, "steamID"),
        avatar_url: getSteamAvatarUrl(getSteamProfileValue(xml, "avatarFull"))
    };
};

const buildSteamLoginUrl = (state: string) => {
    const callback = new URL(`${supabaseUrl}/functions/v1/steam-auth`);
    callback.searchParams.set("action", "callback");
    callback.searchParams.set("state", state);

    const params = new URLSearchParams({
        "openid.ns": openIdNamespace,
        "openid.mode": "checkid_setup",
        "openid.return_to": callback.toString(),
        "openid.realm": `${supabaseUrl}/`,
        "openid.identity": `${openIdNamespace}/identifier_select`,
        "openid.claimed_id": `${openIdNamespace}/identifier_select`
    });
    return `${steamOpenIdUrl}?${params.toString()}`;
};

const startFlow = async (
    flow: "login" | "link",
    siteOrigin: string,
    userId: string | null
) => {
    const admin = getAdminClient();
    const now = new Date();
    const state = randomState();

    const { error: cleanupError } = await admin
        .from("steam_auth_states")
        .delete()
        .lt("expires_at", now.toISOString());
    if (cleanupError) {
        throw cleanupError;
    }

    const { error } = await admin.from("steam_auth_states").insert({
        state,
        flow,
        user_id: userId,
        site_origin: siteOrigin,
        expires_at: new Date(now.getTime() + 10 * 60 * 1000).toISOString()
    });
    if (error) {
        throw error;
    }

    return buildSteamLoginUrl(state);
};

const verifySteamAssertion = async (requestUrl: URL, state: string) => {
    const params = requestUrl.searchParams;
    const callback = new URL(`${supabaseUrl}/functions/v1/steam-auth`);
    const returnToValue = params.get("openid.return_to");
    const claimedId = params.get("openid.claimed_id");
    const identity = params.get("openid.identity");

    const assertionChecks = {
        mode: params.get("openid.mode") === "id_res",
        namespace: params.get("openid.ns") === openIdNamespace,
        endpoint: params.get("openid.op_endpoint") === steamOpenIdUrl,
        returnTo: Boolean(returnToValue),
        claimedId: Boolean(claimedId),
        identityMatches: Boolean(claimedId && claimedId === identity)
    };

    if (Object.values(assertionChecks).some((passed) => !passed)) {
        console.error("Steam assertion fields were invalid:", assertionChecks);
        throw new AuthFlowError("steam_invalid_assertion", "Steam returned an invalid sign-in response.");
    }

    const returnTo = new URL(returnToValue);
    if (
        returnTo.origin !== callback.origin ||
        returnTo.pathname !== callback.pathname ||
        returnTo.searchParams.get("action") !== "callback" ||
        returnTo.searchParams.get("state") !== state ||
        returnTo.searchParams.size !== 2
    ) {
        throw new AuthFlowError("steam_invalid_return", "Steam returned to an unexpected address.");
    }

    const steamIdMatch = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(claimedId);
    if (!steamIdMatch) {
        throw new AuthFlowError("steam_invalid_id", "Steam returned an invalid account identifier.");
    }

    const verificationParams = new URLSearchParams();
    for (const [key, value] of params.entries()) {
        if (key.startsWith("openid.") && key !== "openid.mode") {
            verificationParams.append(key, value);
        }
    }
    verificationParams.set("openid.mode", "check_authentication");

    const response = await fetch(steamOpenIdUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: verificationParams
    });
    const verification = await response.text();

    if (!response.ok || !verification.includes("is_valid:true")) {
        throw new AuthFlowError("steam_verification_failed", "Steam could not verify this sign-in.");
    }

    return steamIdMatch[1];
};

const redirectWithError = (state: SteamFlowState, code: string) => {
    const page = state.flow === "link" ? "account.html" : "profil.html";
    const destination = new URL(page, `${state.site_origin}/`);
    destination.searchParams.set(state.flow === "link" ? "steamError" : "authError", code);
    return Response.redirect(destination.toString(), 303);
};

const handleCallback = async (requestUrl: URL) => {
    const state = requestUrl.searchParams.get("state");
    if (!state) {
        return new Response("Steam sign-in state is missing.", { status: 400 });
    }

    const admin = getAdminClient();
    const { data: flowState, error: stateError } = await admin
        .from("steam_auth_states")
        .select("state, flow, user_id, site_origin, expires_at")
        .eq("state", state)
        .maybeSingle();
    if (stateError) {
        throw stateError;
    }
    if (!flowState || new Date(flowState.expires_at).getTime() < Date.now()) {
        return new Response("Steam sign-in expired. Start again from the site.", { status: 400 });
    }

    try {
        const steamId = await verifySteamAssertion(requestUrl, state);
        const { error: deleteStateError } = await admin
            .from("steam_auth_states")
            .delete()
            .eq("state", state);
        if (deleteStateError) {
            throw deleteStateError;
        }

        if (flowState.flow === "link") {
            const userId = flowState.user_id;
            if (!userId) {
                throw new AuthFlowError("steam_link_user_missing", "The account to link was not found.");
            }

            const { data: userResult, error: userError } = await admin.auth.admin.getUserById(userId);
            if (userError) {
                throw userError;
            }
            if (!userResult.user.email) {
                throw new AuthFlowError("steam_email_required", "Add an email to your account before linking Steam.");
            }

            const { data: existingSteam, error: lookupError } = await admin
                .from("steam_accounts")
                .select("user_id")
                .eq("steam_id", steamId)
                .maybeSingle();
            if (lookupError) {
                throw lookupError;
            }
            if (existingSteam && existingSteam.user_id !== userId) {
                throw new AuthFlowError("steam_already_linked", "This Steam account is already linked to another account.");
            }

            let profile = { persona_name: null as string | null, avatar_url: null as string | null };
            try {
                profile = await fetchSteamProfile(steamId);
            } catch (error) {
                console.error("Could not load public Steam profile:", error);
            }

            if (!existingSteam) {
                const { error: insertError } = await admin
                    .from("steam_accounts")
                    .insert({ steam_id: steamId, user_id: userId, ...profile });
                if (insertError) {
                    if (insertError.code !== "23505") {
                        throw insertError;
                    }

                    const { data: racedSteam, error: racedLookupError } = await admin
                        .from("steam_accounts")
                        .select("user_id")
                        .eq("steam_id", steamId)
                        .maybeSingle();
                    if (racedLookupError || racedSteam?.user_id !== userId) {
                        throw new AuthFlowError("steam_already_linked", "This Steam account is already linked to another account.");
                    }
                }
            } else {
                const { error: updateError } = await admin
                    .from("steam_accounts")
                    .update(profile)
                    .eq("steam_id", steamId);
                if (updateError) {
                    throw updateError;
                }
            }

            const accountUrl = new URL("account.html", `${flowState.site_origin}/`);
            accountUrl.searchParams.set("steam", "linked");
            return Response.redirect(accountUrl.toString(), 303);
        }

        const { data: linkedSteam, error: linkedError } = await admin
            .from("steam_accounts")
            .select("user_id")
            .eq("steam_id", steamId)
            .maybeSingle();
        if (linkedError) {
            throw linkedError;
        }
        if (!linkedSteam) {
            throw new AuthFlowError("steam_not_linked", "Link this Steam account from your NA1ZELCASE account first.");
        }

        const { data: userResult, error: userError } = await admin.auth.admin.getUserById(linkedSteam.user_id);
        if (userError) {
            throw userError;
        }
        if (!userResult.user.email) {
            throw new AuthFlowError("steam_email_required", "The linked account needs an email address to sign in.");
        }

        const accountUrl = new URL("account.html", `${flowState.site_origin}/`);
        const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
            type: "magiclink",
            email: userResult.user.email,
            options: { redirectTo: accountUrl.toString() }
        });
        if (linkError) {
            throw linkError;
        }
        const tokenHash = linkData.properties?.hashed_token;
        if (!tokenHash) {
            throw new Error("Supabase did not return a sign-in token.");
        }

        accountUrl.hash = new URLSearchParams({ steam_token_hash: tokenHash }).toString();
        return Response.redirect(accountUrl.toString(), 303);
    } catch (error) {
        const code = error instanceof AuthFlowError ? error.code : "steam_failed";
        console.error("Steam authentication failed:", error);
        return redirectWithError(flowState as SteamFlowState, code);
    }
};

Deno.serve(async (request) => {
    const requestUrl = new URL(request.url);
    const action = requestUrl.searchParams.get("action");
    const origin = request.headers.get("origin");

    if (request.method === "OPTIONS") {
        try {
            const allowedOrigin = getAllowedOrigin(origin);
            return new Response("ok", {
                headers: {
                    "Access-Control-Allow-Origin": allowedOrigin,
                    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
                    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                    "Vary": "Origin"
                }
            });
        } catch {
            return new Response("Origin not allowed.", { status: 403 });
        }
    }

    try {
        if (action === "callback" && request.method === "GET") {
            return await handleCallback(requestUrl);
        }

        if (action === "shop_catalog" && request.method === "GET") {
            const siteOrigin = getAllowedOrigin(origin);
            const { cases, drops } = await loadShopCatalog(getAdminClient());
            return jsonResponse({ cases, drops }, 200, siteOrigin);
        }

        if (action === "start" && request.method === "GET" && requestUrl.searchParams.get("flow") === "login") {
            const siteOrigin = getAllowedOrigin(requestUrl.searchParams.get("site"));
            const steamUrl = await startFlow("login", siteOrigin, null);
            return Response.redirect(steamUrl, 302);
        }

        const adminActions = ["admin_state", "admin_save_catalog", "admin_save_promo", "admin_disable_promo", "admin_adjust_balance"];
        if (["inventory", "case_open", "case_sell", "case_upgrade", "promo_apply", ...adminActions].includes(action) && request.method === "POST") {
            const siteOrigin = getAllowedOrigin(origin);
            const authorization = request.headers.get("authorization") ?? "";
            const accessToken = /^Bearer\s+(.+)$/i.exec(authorization)?.[1];
            if (!accessToken) {
                return jsonResponse({ error: "Увійди в акаунт, щоб користуватися кейсами." }, 401, siteOrigin);
            }

            const admin = getAdminClient();
            const { data: userResult, error: userError } = await admin.auth.getUser(accessToken);
            if (userError || !userResult.user) {
                return jsonResponse({ error: "Сесію завершено. Увійди знову." }, 401, siteOrigin);
            }
            const userId = userResult.user.id;

            if (adminActions.includes(action ?? "") && !(await isSiteAdmin(admin, userId))) {
                return jsonResponse({ error: "У цього акаунта немає прав адміністратора." }, 403, siteOrigin);
            }

            if (adminActions.includes(action ?? "")) {
                const body = await request.json();
                if (action === "admin_state") {
                    const [{ data: caseRows, error: caseError }, { data: dropRows, error: dropError },
                        { data: promos, error: promoError }, { data: balances, error: balanceError }, usersResult] = await Promise.all([
                        admin.from("shop_cases").select("*").order("sort_order").order("name"),
                        admin.from("shop_drops").select("*").order("item_name"),
                        admin.from("case_promotions").select("code, discount_percent, is_active, expires_at, promo_type, bonus_amount").order("code"),
                        admin.from("user_balances").select("user_id, balance").order("user_id").limit(500),
                        admin.auth.admin.listUsers({ page: 1, perPage: 500 })
                    ]);
                    if (caseError) throw caseError;
                    if (dropError) throw dropError;
                    if (promoError) throw promoError;
                    if (balanceError) throw balanceError;
                    if (usersResult.error) throw usersResult.error;
                    const balanceMap = new Map((balances ?? []).map((row) => [row.user_id, row.balance]));
                    const users = usersResult.data.users.map((user) => ({
                        id: user.id, email: user.email ?? "(без email)", balance: balanceMap.get(user.id) ?? 0
                    }));
                    return jsonResponse({ cases: caseRows ?? [], drops: dropRows ?? [], promos: promos ?? [], users }, 200, siteOrigin);
                }
                if (action === "admin_save_catalog") {
                    if (!Array.isArray(body.cases) || !Array.isArray(body.drops)) {
                        return jsonResponse({ error: "Надішли список кейсів і дропів." }, 400, siteOrigin);
                    }
                    if (body.cases.length > 80 || body.drops.length > 1000) {
                        return jsonResponse({ error: "Забагато рядків каталогу." }, 400, siteOrigin);
                    }
                    if (!body.cases.length || !body.drops.length) {
                        return jsonResponse({ error: "Залиши хоча б один кейс і один предмет." }, 400, siteOrigin);
                    }
                    const caseIds = new Set<string>();
                    const dropNames = new Set<string>();
                    for (const item of body.cases) {
                        if (typeof item.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id)
                            || !item.name?.trim() || !item.theme?.trim() || !Number.isFinite(Number(item.price))
                            || Number(item.price) <= 0 || !Number.isFinite(Number(item.rare_boost))
                            || Number(item.rare_boost) < 0 || Number(item.rare_boost) > 10
                            || (item.drop_pool !== null && !Array.isArray(item.drop_pool))
                            || typeof item.is_active !== "boolean" || !Number.isInteger(Number(item.sort_order))) {
                            return jsonResponse({ error: `Перевір поля кейсу «${item.name ?? item.id ?? "?"}».` }, 400, siteOrigin);
                        }
                        if (caseIds.has(item.id)) return jsonResponse({ error: `ID кейсу «${item.id}» повторюється.` }, 400, siteOrigin);
                        caseIds.add(item.id);
                    }
                    for (const item of body.drops) {
                        if (!item.item_name?.trim() || !item.rarity?.trim() || !Number.isFinite(Number(item.item_value))
                            || Number(item.item_value) < 0 || !Number.isFinite(Number(item.weight)) || Number(item.weight) <= 0
                            || !Number.isInteger(Number(item.tier)) || Number(item.tier) < 0 || Number(item.tier) > 10) {
                            return jsonResponse({ error: `Перевір поля дропу «${item.item_name ?? "?"}».` }, 400, siteOrigin);
                        }
                        if (dropNames.has(item.item_name)) return jsonResponse({ error: `Предмет «${item.item_name}» повторюється.` }, 400, siteOrigin);
                        dropNames.add(item.item_name);
                    }
                    for (const item of body.cases) {
                        if (Array.isArray(item.drop_pool) && item.drop_pool.some((name: string) => !dropNames.has(name))) {
                            return jsonResponse({ error: `У кейсі «${item.name}» є предмет, якого немає у списку дропів.` }, 400, siteOrigin);
                        }
                    }
                    const { error } = await admin.rpc("admin_replace_shop_catalog", {
                        p_cases: body.cases, p_drops: body.drops
                    });
                    if (error) throw error;
                    return jsonResponse({ saved: true }, 200, siteOrigin);
                }
                if (action === "admin_save_promo") {
                    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
                    const type = body.promo_type;
                    const bonus = Number(body.bonus_amount);
                    const percent = body.discount_percent === null || body.discount_percent === "" ? null : Number(body.discount_percent);
                    if (!/^[A-Z0-9_-]{3,24}$/.test(code) || !["case_discount", "balance_bonus"].includes(type)) {
                        return jsonResponse({ error: "Перевір код і тип промокоду." }, 400, siteOrigin);
                    }
                    if ((type === "case_discount" && (!Number.isInteger(percent) || percent < 1 || percent > 90))
                        || (type === "balance_bonus" && (!Number.isFinite(bonus) || bonus <= 0))) {
                        return jsonResponse({ error: "Знижка має бути 1–90%, бонус — додатною сумою." }, 400, siteOrigin);
                    }
                    const expiresAt = body.expires_at ? new Date(body.expires_at).toISOString() : null;
                    const { error } = await admin.from("case_promotions").upsert({
                        code, promo_type: type, discount_percent: type === "case_discount" ? percent : null,
                        bonus_amount: type === "balance_bonus" ? bonus : 0,
                        expires_at: expiresAt, is_active: body.is_active !== false
                    }, { onConflict: "code" });
                    if (error) throw error;
                    return jsonResponse({ saved: true }, 200, siteOrigin);
                }
                if (action === "admin_disable_promo") {
                    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
                    const { error } = await admin.from("case_promotions").update({ is_active: false }).eq("code", code);
                    if (error) throw error;
                    return jsonResponse({ saved: true }, 200, siteOrigin);
                }
                if (action === "admin_adjust_balance") {
                    const userIdToAdjust = typeof body.userId === "string" ? body.userId : "";
                    const delta = Number(body.delta);
                    if (!userIdToAdjust || !Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 10000000) {
                        return jsonResponse({ error: "Вкажи користувача та ненульову суму корекції." }, 400, siteOrigin);
                    }
                    const { data: balance, error } = await admin.rpc("admin_adjust_balance", {
                        p_user_id: userIdToAdjust, p_delta: delta
                    });
                    if (error) throw error;
                    return jsonResponse({ balance }, 200, siteOrigin);
                }
            }

            if (action === "inventory") {
                const [{ data: items, error: itemsError }, { data: balanceRow, error: balanceError }] = await Promise.all([
                    admin.from("case_inventory")
                        .select("id, item_name, rarity, item_value, source_case, created_at")
                        .eq("user_id", userId)
                        .order("created_at", { ascending: false }),
                    admin.from("user_balances")
                        .select("balance")
                        .eq("user_id", userId)
                        .maybeSingle()
                ]);
                if (itemsError) throw itemsError;
                if (balanceError) throw balanceError;
                return jsonResponse({ items: items ?? [], balance: balanceRow?.balance ?? 0 }, 200, siteOrigin);
            }

            const body = await request.json();
            if (action === "promo_apply") {
                const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
                if (!code) return jsonResponse({ error: "Введи промокод." }, 400, siteOrigin);
                const { data: promo, error: promoError } = await admin.from("case_promotions")
                    .select("code, promo_type, discount_percent, bonus_amount, expires_at")
                    .eq("code", code)
                    .eq("is_active", true)
                    .maybeSingle();
                if (promoError) throw promoError;
                if (!promo || (promo.expires_at && new Date(promo.expires_at).getTime() <= Date.now())) {
                    return jsonResponse({ error: "Промокод недійсний або вже завершився." }, 400, siteOrigin);
                }
                if (promo.promo_type === "balance_bonus") {
                    const { data: redemption, error: redemptionError } = await admin.rpc("redeem_balance_promo", {
                        p_user_id: userId,
                        p_code: promo.code
                    });
                    if (redemptionError) throw redemptionError;
                    return jsonResponse({
                        code: promo.code,
                        promoType: promo.promo_type,
                        bonusAmount: redemption.bonus_amount,
                        balance: redemption.balance
                    }, 200, siteOrigin);
                }
                const { data: redemption, error: redemptionError } = await admin.from("case_promo_redemptions")
                    .select("id")
                    .eq("user_id", userId)
                    .eq("promo_code", code)
                    .maybeSingle();
                if (redemptionError) throw redemptionError;
                if (redemption) return jsonResponse({ error: "Ти вже використав цей промокод." }, 409, siteOrigin);
                return jsonResponse({
                    code: promo.code,
                    promoType: promo.promo_type,
                    discountPercent: promo.discount_percent,
                    expiresAt: promo.expires_at
                }, 200, siteOrigin);
            }

            if (action === "case_open") {
                const caseId = typeof body.caseId === "string" ? body.caseId : "";
                const { cases, drops } = await loadShopCatalog(admin);
                const caseData = cases.find((entry) => entry.id === caseId);
                if (!caseData) return jsonResponse({ error: "Такого кейсу немає." }, 400, siteOrigin);
                const drop = chooseCaseDrop(caseData, drops);
                const { data, error } = await admin.rpc("purchase_case", {
                    p_user_id: userId,
                    p_case_id: caseId,
                    p_item_name: drop.item,
                    p_rarity: drop.rarity,
                    p_item_value: drop.value,
                    p_promo_code: typeof body.promoCode === "string" ? body.promoCode.trim().toUpperCase() : null
                });
                if (error) {
                    if (error.message.includes("Insufficient balance")) {
                        return jsonResponse({ error: "На балансі недостатньо коштів для цього кейсу." }, 402, siteOrigin);
                    }
                    throw error;
                }
                return jsonResponse({
                    balance: data.balance,
                    price: data.price,
                    finalPrice: data.final_price,
                    discountPercent: data.discount_percent,
                    item: { id: data.item_id, item_name: drop.item, rarity: drop.rarity, item_value: drop.value, source_case: caseId },
                    caseName: caseData.name,
                    dropChance: drop.chance
                }, 200, siteOrigin);
            }

            if (action === "case_sell") {
                const itemId = typeof body.itemId === "string" ? body.itemId : "";
                if (!itemId) return jsonResponse({ error: "Не вдалося визначити предмет для продажу." }, 400, siteOrigin);
                const { data: sale, error: saleError } = await admin.rpc("sell_case_item", {
                    p_user_id: userId,
                    p_item_id: itemId
                });
                if (saleError) {
                    if (saleError.code === "P0002") {
                        return jsonResponse({ error: "Предмет уже проданий або відсутній в інвентарі." }, 404, siteOrigin);
                    }
                    throw saleError;
                }
                return jsonResponse({ balance: sale.balance, soldValue: sale.sold_value }, 200, siteOrigin);
            }

            const sourceId = typeof body.itemId === "string" ? body.itemId : "";
            const targetName = typeof body.targetItem === "string" ? body.targetItem : "";
            const { drops } = await loadShopCatalog(admin);
            const target = drops.find((drop) => drop.item === targetName);
            if (!sourceId || !target) return jsonResponse({ error: "Обери предмет і ціль апгрейду." }, 400, siteOrigin);

            const { data: source, error: sourceError } = await admin.from("case_inventory")
                .select("id, item_name, rarity, item_value")
                .eq("id", sourceId)
                .eq("user_id", userId)
                .maybeSingle();
            if (sourceError) throw sourceError;
            if (!source) return jsonResponse({ error: "Предмет не знайдено в інвентарі." }, 404, siteOrigin);
            const sourceValue = Number(source.item_value);
            if (target.value <= sourceValue) {
                return jsonResponse({ error: "Ціль має бути дорожчою за вибраний предмет." }, 400, siteOrigin);
            }

            const chance = Math.min(85, Math.max(3, Math.floor((sourceValue / target.value) * 90)));
            const roll = secureRandom() * 100;
            const success = roll < chance;
            const { error: upgradeError } = await admin.rpc("upgrade_case_item", {
                p_user_id: userId,
                p_item_id: sourceId,
                p_success: success,
                p_target_name: target.item,
                p_target_rarity: target.rarity,
                p_target_value: target.value
            });
            if (upgradeError) throw upgradeError;
            return jsonResponse({
                success,
                chance,
                roll,
                item: success ? { item_name: target.item, rarity: target.rarity, item_value: target.value } : null
            }, 200, siteOrigin);
        }

        if (action === "status" && request.method === "POST") {
            const siteOrigin = getAllowedOrigin(origin);
            const authorization = request.headers.get("authorization") ?? "";
            const accessToken = /^Bearer\s+(.+)$/i.exec(authorization)?.[1];
            if (!accessToken) {
                return jsonResponse({ error: "Sign in to view your Steam profile." }, 401, siteOrigin);
            }

            const admin = getAdminClient();
            const { data: userResult, error: userError } = await admin.auth.getUser(accessToken);
            if (userError || !userResult.user) {
                return jsonResponse({ error: "Your session expired. Sign in again." }, 401, siteOrigin);
            }

            const { data: steamAccount, error: steamError } = await admin
                .from("steam_accounts")
                .select("steam_id, persona_name, avatar_url")
                .eq("user_id", userResult.user.id)
                .maybeSingle();
            if (steamError) {
                throw steamError;
            }

            const { data: balanceAccount } = await admin
                .from("user_balances")
                .select("balance")
                .eq("user_id", userResult.user.id)
                .maybeSingle();
            const balance = balanceAccount?.balance ?? 0;

            if (!steamAccount) {
                return jsonResponse({ linked: false, balance }, 200, siteOrigin);
            }

            let profile = {
                persona_name: steamAccount.persona_name,
                avatar_url: steamAccount.avatar_url
            };
            if (!profile.persona_name || !profile.avatar_url) {
                try {
                    profile = await fetchSteamProfile(steamAccount.steam_id);
                    const { error: updateError } = await admin
                        .from("steam_accounts")
                        .update(profile)
                        .eq("steam_id", steamAccount.steam_id);
                    if (updateError) {
                        throw updateError;
                    }
                } catch (error) {
                    console.error("Could not refresh public Steam profile:", error);
                }
            }

            return jsonResponse({
                linked: true,
                balance,
                steam: {
                    steam_id: steamAccount.steam_id,
                    persona_name: profile.persona_name,
                    avatar_url: profile.avatar_url,
                    profile_url: `https://steamcommunity.com/profiles/${steamAccount.steam_id}/`
                }
            }, 200, siteOrigin);
        }

        if (action === "topup_create" && request.method === "POST") {
            const siteOrigin = getAllowedOrigin(origin);
            const authorization = request.headers.get("authorization") ?? "";
            const accessToken = /^Bearer\s+(.+)$/i.exec(authorization)?.[1];
            if (!accessToken) {
                return jsonResponse({ error: "Спочатку увійди у свій акаунт." }, 401, siteOrigin);
            }

            const admin = getAdminClient();
            const { data: userResult, error: userError } = await admin.auth.getUser(accessToken);
            if (userError || !userResult.user) {
                return jsonResponse({ error: "Сеанс завершено. Увійди знову." }, 401, siteOrigin);
            }

            const body = await request.json();
            const amount = Number(body.amount);
            if (!Number.isFinite(amount) || amount < 20 || amount > 25000) {
                return jsonResponse({ error: "Вкажи суму від 20 до 25000 ₴." }, 400, siteOrigin);
            }

            const merchantAccount = Deno.env.get("WAYFORPAY_MERCHANT_ACCOUNT")?.trim() ?? "";
            const merchantSecretKey = Deno.env.get("WAYFORPAY_MERCHANT_SECRET")?.trim() ?? "";
            if (!merchantAccount || !merchantSecretKey) {
                throw new Error("WayForPay secrets are not configured.");
            }

            const normalizedAmount = Math.round(amount * 100) / 100;
            const { data: topup, error: topupError } = await admin
                .from("balance_topups")
                .insert({ user_id: userResult.user.id, amount: normalizedAmount })
                .select("id")
                .single();
            if (topupError || !topup) {
                throw topupError ?? new Error("Не вдалося створити заявку на поповнення.");
            }

            const redirectUrl = new URL("account.html", siteOrigin);
            redirectUrl.searchParams.set("topup", "success");
            const callbackUrl = `${supabaseUrl}/functions/v1/steam-auth?action=topup_callback`;
            // WayForPay expects the host name here, without scheme or port.
            const domain = new URL(siteOrigin).hostname;
            const orderReference = topup.id;
            const orderDate = Math.floor(Date.now() / 1000);
            const amountText = normalizedAmount.toFixed(2);
            const currency = "UAH";
            const productName = "Поповнення балансу NA1ZELCASE";

            const signatureData = [
                merchantAccount,
                domain,
                orderReference,
                String(orderDate),
                amountText,
                currency,
                productName,
                "1",
                amountText
            ].join(";");
            const merchantSignature = hmacMd5(signatureData, merchantSecretKey);

            const invoiceResponse = await fetch("https://api.wayforpay.com/api", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    transactionType: "CREATE_INVOICE",
                    apiVersion: 1,
                    merchantAccount,
                    merchantAuthType: "SimpleSignature",
                    merchantDomainName: domain,
                    merchantSignature,
                    orderReference,
                    orderDate,
                    amount: amountText,
                    currency,
                    productName: [productName],
                    productCount: [1],
                    productPrice: [amountText],
                    serviceUrl: callbackUrl,
                    returnUrl: redirectUrl.toString(),
                    language: "UA"
                })
            });
            const invoiceResult = await invoiceResponse.json();
            const checkoutUrl = String(invoiceResult.invoiceUrl ?? "");
            if (!invoiceResponse.ok || !checkoutUrl) {
                const providerReason = String(invoiceResult.reason ?? invoiceResult.reasonCode ?? "");
                throw new Error(`WayForPay не створив рахунок${providerReason ? ` (${providerReason})` : ""}.`);
            }

            const { error: invoiceUpdateError } = await admin
                .from("balance_topups")
                .update({
                    invoice_id: orderReference,
                    status: "processing",
                    provider_status: "created",
                    page_url: checkoutUrl
                })
                .eq("id", topup.id);
            if (invoiceUpdateError) {
                throw invoiceUpdateError;
            }

            return jsonResponse({
                checkoutUrl,
                invoiceId: orderReference
            }, 200, siteOrigin);
        }

        if (action === "topup_callback" && request.method === "POST") {
            const contentType = request.headers.get("content-type") ?? "";
            let body: Record<string, unknown>;
            if (contentType.includes("application/json")) {
                body = await request.json();
            } else {
                body = Object.fromEntries(await request.formData());
            }
            const invoiceId = String(body.orderReference ?? body.invoiceId ?? "");
            if (!invoiceId) {
                return new Response("Missing orderReference", { status: 400 });
            }

            const merchantSecretKey = Deno.env.get("WAYFORPAY_MERCHANT_SECRET")?.trim() ?? "";
            if (!merchantSecretKey) {
                throw new Error("WayForPay secrets are not configured.");
            }
            const callbackSignatureData = [
                body.merchantAccount,
                body.orderReference,
                body.amount,
                body.currency,
                body.authCode,
                body.cardPan,
                body.transactionStatus,
                body.reasonCode
            ].join(";");
            const receivedSignature = String(body.merchantSignature ?? "");
            if (hmacMd5(callbackSignatureData, merchantSecretKey) !== receivedSignature) {
                return new Response("Invalid signature", { status: 400 });
            }

            const admin = getAdminClient();
            const { data: topup, error: topupLookupError } = await admin
                .from("balance_topups")
                .select("amount")
                .eq("invoice_id", invoiceId)
                .maybeSingle();
            if (topupLookupError) {
                throw topupLookupError;
            }
            const transactionStatus = String(body.transactionStatus ?? "").toLowerCase();
            if (transactionStatus === "approved") {
                if (!topup) {
                    throw new Error("Approved WayForPay invoice was not found in balance_topups.");
                }
                const paidAmount = Math.round(Number(body.amount) * 100);
                const expectedAmount = Math.round(Number(topup.amount) * 100);
                if (!Number.isFinite(paidAmount) || paidAmount !== expectedAmount) {
                    await admin
                        .from("balance_topups")
                        .update({ status: "failed", provider_status: "amount_mismatch" })
                        .eq("invoice_id", invoiceId);
                    throw new Error("Approved WayForPay invoice amount does not match the top-up.");
                }

                const { error: finalizeError } = await admin.rpc(
                    "finalize_balance_topup",
                    { p_invoice_id: invoiceId }
                );
                if (finalizeError) {
                    throw finalizeError;
                }
            } else if (["declined", "pending", "expired", "refunded"].includes(transactionStatus)) {
                const failedStatus = transactionStatus === "expired" ? "expired" : "failed";
                await admin
                    .from("balance_topups")
                    .update({ status: failedStatus, provider_status: transactionStatus })
                    .eq("invoice_id", invoiceId);
            }

            const time = Math.floor(Date.now() / 1000);
            const responseSignature = hmacMd5(
                [invoiceId, "accept", String(time)].join(";"),
                merchantSecretKey
            );
            return jsonResponse({
                orderReference: invoiceId,
                status: "accept",
                time,
                signature: responseSignature
            }, 200);
        }

        if (action === "topup_status" && request.method === "POST") {
            const siteOrigin = getAllowedOrigin(origin);
            const authorization = request.headers.get("authorization") ?? "";
            const accessToken = /^Bearer\s+(.+)$/i.exec(authorization)?.[1];
            if (!accessToken) {
                return jsonResponse({ error: "Спочатку увійди у свій акаунт." }, 401, siteOrigin);
            }

            const admin = getAdminClient();
            const { data: userResult, error: userError } = await admin.auth.getUser(accessToken);
            if (userError || !userResult.user) {
                return jsonResponse({ error: "Сеанс завершено. Увійди знову." }, 401, siteOrigin);
            }

            const body = await request.json();
            const invoiceId = String(body.invoiceId ?? "");
            if (!invoiceId) {
                return jsonResponse({ error: "Не вказано рахунок." }, 400, siteOrigin);
            }

            const { data: topup, error: topupError } = await admin
                .from("balance_topups")
                .select("user_id, status, amount")
                .eq("invoice_id", invoiceId)
                .maybeSingle();
            if (topupError) {
                throw topupError;
            }
            if (!topup || topup.user_id !== userResult.user.id) {
                return jsonResponse({ error: "Рахунок не знайдено." }, 404, siteOrigin);
            }

            if (topup.status !== "finalized") {
                const merchantAccount = Deno.env.get("WAYFORPAY_MERCHANT_ACCOUNT")?.trim() ?? "";
                const merchantSecretKey = Deno.env.get("WAYFORPAY_MERCHANT_SECRET")?.trim() ?? "";
                if (merchantAccount && merchantSecretKey) {
                    const merchantSignature = hmacMd5(
                        `${merchantAccount};${invoiceId}`,
                        merchantSecretKey
                    );
                    const statusResponse = await fetch("https://api.wayforpay.com/api", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            transactionType: "CHECK_STATUS",
                            apiVersion: 1,
                            merchantAccount,
                            orderReference: invoiceId,
                            merchantSignature
                        })
                    });
                    if (!statusResponse.ok) {
                        throw new Error(`WayForPay status check failed (${statusResponse.status}).`);
                    }
                    const statusResult = await statusResponse.json();
                    const transactionStatus = String(statusResult.transactionStatus ?? "").toLowerCase();

                    if (transactionStatus === "approved") {
                        const paidAmount = Math.round(Number(statusResult.amount) * 100);
                        const expectedAmount = Math.round(Number(topup.amount) * 100);
                        if (Number.isFinite(paidAmount) && paidAmount === expectedAmount) {
                            const { error: finalizeError } = await admin.rpc(
                                "finalize_balance_topup",
                                { p_invoice_id: invoiceId }
                            );
                            if (finalizeError) {
                                throw finalizeError;
                            }
                        }
                    } else if (["declined", "expired", "refunded"].includes(transactionStatus)) {
                        await admin
                            .from("balance_topups")
                            .update({
                                status: transactionStatus === "expired" ? "expired" : "failed",
                                provider_status: transactionStatus
                            })
                            .eq("invoice_id", invoiceId);
                    }
                }
            }

            const { data: finalizedTopup } = await admin
                .from("balance_topups")
                .select("status")
                .eq("invoice_id", invoiceId)
                .maybeSingle();

            const { data: balanceAccount } = await admin
                .from("user_balances")
                .select("balance")
                .eq("user_id", userResult.user.id)
                .maybeSingle();

            return jsonResponse({
                status: finalizedTopup?.status ?? topup.status,
                balance: balanceAccount?.balance ?? 0
            }, 200, siteOrigin);
        }

        if (action === "start" && request.method === "POST" && requestUrl.searchParams.get("flow") === "link") {
            const siteOrigin = getAllowedOrigin(origin);
            const authorization = request.headers.get("authorization") ?? "";
            const accessToken = /^Bearer\s+(.+)$/i.exec(authorization)?.[1];
            if (!accessToken) {
                return jsonResponse({ error: "Sign in before linking Steam." }, 401, siteOrigin);
            }

            const admin = getAdminClient();
            const { data: userResult, error: userError } = await admin.auth.getUser(accessToken);
            if (userError || !userResult.user) {
                return jsonResponse({ error: "Your session expired. Sign in again." }, 401, siteOrigin);
            }

            const steamUrl = await startFlow("link", siteOrigin, userResult.user.id);
            return jsonResponse({ url: steamUrl }, 200, siteOrigin);
        }

        return new Response("Not found.", { status: 404 });
    } catch (error) {
        console.error("Steam authentication request failed:", error);
        const detail = error instanceof Error
            ? error.message
            : error && typeof error === "object" && "message" in error
                ? String(error.message)
                : String(error ?? "Unexpected Steam authentication error.");
        const message = detail || "Unexpected Steam authentication error.";
        let responseOrigin: string | undefined;
        try {
            responseOrigin = getAllowedOrigin(origin);
        } catch {
            responseOrigin = undefined;
        }
        return jsonResponse({ error: message }, 400, responseOrigin);
    }
});
