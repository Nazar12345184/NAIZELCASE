import { STEAM_AUTH_URL, SUPABASE_PUBLISHABLE_KEY, supabase } from "./supabase.js";

const status = document.querySelector("#admin-status");
const accessHelp = document.querySelector("#admin-access-help");
const consolePanel = document.querySelector("#admin-console");
const casesEditor = document.querySelector("#admin-cases-json");
const dropsEditor = document.querySelector("#admin-drops-json");
let session = null;
let users = [];

const setStatus = (message, isError = false) => {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "success";
};

const adminApi = async (action, body = {}) => {
    const response = await fetch(`${STEAM_AUTH_URL}?action=${action}`, {
        method: "POST",
        headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Помилка запиту до адмін-панелі.");
    return result;
};

const renderPromos = (promos) => {
    const tbody = document.querySelector("#admin-promos");
    tbody.replaceChildren();
    promos.forEach((promo) => {
        const row = document.createElement("tr");
        const values = [
            promo.code,
            promo.promo_type === "balance_bonus" ? "Бонус балансу" : "Знижка",
            promo.promo_type === "balance_bonus" ? `${Number(promo.bonus_amount).toFixed(2)} ₴` : `${promo.discount_percent}%`,
            promo.expires_at ? new Date(promo.expires_at).toLocaleString("uk-UA") : "Без строку",
            promo.is_active ? "Активний" : "Вимкнений"
        ];
        values.forEach((value) => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.append(cell);
        });
        const actionCell = document.createElement("td");
        if (promo.is_active) {
            const disable = document.createElement("button");
            disable.type = "button";
            disable.className = "admin-danger-button";
            disable.textContent = "Вимкнути";
            disable.addEventListener("click", async () => {
                disable.disabled = true;
                try {
                    await adminApi("admin_disable_promo", { code: promo.code });
                    await loadState();
                    setStatus(`Промокод ${promo.code} вимкнено.`);
                } catch (error) {
                    setStatus(error.message, true);
                    disable.disabled = false;
                }
            });
            actionCell.append(disable);
        }
        row.append(actionCell);
        tbody.append(row);
    });
};

const renderUsers = () => {
    const tbody = document.querySelector("#admin-users");
    const select = document.querySelector("#admin-balance-form [name='user_id']");
    tbody.replaceChildren();
    select.replaceChildren(new Option("Обери акаунт", ""));
    users.forEach((user) => {
        const option = new Option(`${user.email} · ${Number(user.balance).toFixed(2)} ₴`, user.id);
        select.add(option);
        const row = document.createElement("tr");
        [user.email, user.id, `${Number(user.balance).toFixed(2)} ₴`].forEach((value) => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.append(cell);
        });
        tbody.append(row);
    });
};

const loadState = async () => {
    const state = await adminApi("admin_state");
    casesEditor.value = JSON.stringify(state.cases, null, 2);
    dropsEditor.value = JSON.stringify(state.drops, null, 2);
    renderPromos(state.promos);
    users = state.users;
    renderUsers();
};

document.querySelector("#admin-save-catalog").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
        const cases = JSON.parse(casesEditor.value);
        const drops = JSON.parse(dropsEditor.value);
        await adminApi("admin_save_catalog", { cases, drops });
        await loadState();
        setStatus("Каталог збережено. Нові ціни та шанси вже використовуються магазином.");
    } catch (error) {
        setStatus(error instanceof Error ? error.message : "Перевір JSON у списку кейсів і дропів.", true);
    } finally {
        button.disabled = false;
    }
});

document.querySelector("#admin-promo-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button[type='submit']");
    const values = new FormData(form);
    const expiry = values.get("expires_at");
    button.disabled = true;
    try {
        await adminApi("admin_save_promo", {
            code: values.get("code"),
            promo_type: values.get("promo_type"),
            discount_percent: values.get("discount_percent"),
            bonus_amount: values.get("bonus_amount"),
            expires_at: expiry ? new Date(expiry).toISOString() : null,
            is_active: true
        });
        form.reset();
        form.elements.bonus_amount.value = "0";
        await loadState();
        setStatus("Промокод збережено.");
    } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error), true);
    } finally {
        button.disabled = false;
    }
});

document.querySelector("#admin-balance-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button[type='submit']");
    const values = new FormData(form);
    button.disabled = true;
    try {
        const result = await adminApi("admin_adjust_balance", {
            userId: values.get("user_id"), delta: Number(values.get("delta"))
        });
        await loadState();
        setStatus(`Баланс оновлено: ${Number(result.balance).toFixed(2)} ₴.`);
    } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error), true);
    } finally {
        button.disabled = false;
    }
});

const start = async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    session = data.session;
    if (!session) {
        accessHelp.hidden = false;
        document.querySelector("#admin-user-id").textContent = "Спочатку увійди на сторінці профілю.";
        document.querySelector("#admin-grant-sql").textContent = "";
        setStatus("Увійди, щоб перевірити права адміністратора.", true);
        return;
    }
    document.querySelector("#admin-user-id").textContent = session.user.id;
    document.querySelector("#admin-grant-sql").textContent = `insert into public.site_admins (user_id) values ('${session.user.id}') on conflict do nothing;`;
    try {
        await loadState();
        consolePanel.hidden = false;
        accessHelp.hidden = true;
        setStatus("Адмін-панель готова.");
    } catch (error) {
        accessHelp.hidden = false;
        const message = error instanceof Error ? error.message : String(error);
        const schemaMissing = /relation .* does not exist|could not find (the )?table .*schema cache/i.test(message);
        const helpTitle = document.querySelector("#admin-help-title");
        const helpMessage = document.querySelector("#admin-help-message");
        const grantBox = document.querySelector("#admin-grant-box");
        if (schemaMissing) {
            helpTitle.textContent = "Не застосовано міграцію адмін-панелі";
            helpMessage.textContent = "У базі бракує таблиці. Спочатку виконай повний файл 20261206190000_admin_panel_catalog.sql у Supabase SQL Editor.";
            grantBox.hidden = true;
        } else if (message.includes("немає прав адміністратора")) {
            helpTitle.textContent = "Потрібен доступ адміністратора";
            helpMessage.textContent = `Твій ID акаунта: ${session.user.id}`;
            grantBox.hidden = false;
        } else {
            helpTitle.textContent = "Не вдалося завантажити адмін-панель";
            helpMessage.textContent = message;
            grantBox.hidden = true;
        }
        setStatus(message, true);
    }
};

start().catch((error) => setStatus(error instanceof Error ? error.message : String(error), true));
