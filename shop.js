import { STEAM_AUTH_URL, SUPABASE_PUBLISHABLE_KEY, supabase } from "./supabase.js";

let cases = [
    { id: "green-frontier", name: "Зелений рубіж", theme: "FIELD SERIES", accent: "green", mark: "✳", description: "Хакі, польовий камуфляж і тактичний настрій.", price: 20, rareBoost: 0 },
    { id: "night-shift", name: "Нічна зміна", theme: "AFTER HOURS", accent: "blue", mark: "✦", description: "Темні скіни з холодними синіми акцентами.", price: 25, rareBoost: 0.12 },
    { id: "neon-rush", name: "Неонова гонка", theme: "NEON RUSH", accent: "pink", mark: "ϟ", description: "Яскравий неон для швидких і сміливих.", price: 35, rareBoost: 0.25 },
    { id: "gold-standard", name: "Золота колекція", theme: "GOLD STANDARD", accent: "gold", mark: "★", description: "Теплі золоті відтінки та преміальний стиль.", price: 55, rareBoost: 0.65 },
    { id: "cold-front", name: "Крижаний імпульс", theme: "COLD FRONT", accent: "ice", mark: "❄", description: "Лід, сталь і прохолодна палітра.", price: 40, rareBoost: 0.3 },
    { id: "pixel-drop", name: "Піксельний хаос", theme: "PIXEL DROP", accent: "purple", mark: "▦", description: "Аркадні кольори та піксельні візерунки.", price: 30, rareBoost: 0.2 },
    { id: "red-alert", name: "Червоний код", theme: "RED ALERT", accent: "red", mark: "◆", description: "Контрастні червоні скіни з характером.", price: 45, rareBoost: 0.35 },
    { id: "secret-stash", name: "Таємний арсенал", theme: "SECRET STASH", accent: "dark", mark: "?", description: "Збірка несподіваних знахідок з усіх серій.", price: 90, rareBoost: 0.9 },
    { id: "chroma-2", name: "Chroma 2 Case", theme: "CS2 · CHROMA 2", accent: "gold", mark: "C2", description: "Класичний кейс із P250 Valence, AK Elite Build та M4A1-S Hyper Beast.", price: 50, rareBoost: 0.18, caseImage: "https://community.skin.club/wp-content/uploads/2024/11/Chroma-2-Case_LR.webp", dropPool: ["P250 | Валентність", "AK-47 | Елітне спорядження", "M4A1-S | Гіперзвір", "AWP | Бог червів"] },
    { id: "operation-phoenix", name: "Operation Phoenix Case", theme: "CS2 · PHOENIX", accent: "red", mark: "PH", description: "Кейс операції «Фенікс» із USP-S Guardian, AK Redline та AWP Asiimov.", price: 75, rareBoost: 0.24, caseImage: "https://skin.club/community/wp-content/uploads/2024/11/Operation-Phoenix-Weapon-Case_LR.webp", dropPool: ["USP-S | Страж", "AK-47 | Червона лінія", "AWP | Азімов"] }
];
let drops = [
    { item: "MP9 | Гора Фудзі", rarity: "Mil-Spec", value: 25, weight: 30, tier: 0 },
    { item: "P250 | Валентність", rarity: "Mil-Spec", value: 45, weight: 22, tier: 0 },
    { item: "AK-47 | Елітне спорядження", rarity: "Restricted", value: 180, weight: 15, tier: 1 },
    { item: "AWP | Фобос", rarity: "Classified", value: 250, weight: 10, tier: 2 },
    { item: "USP-S | Неонуар", rarity: "Covert", value: 900, weight: 5, tier: 3 },
    { item: "★ Ніж-боуї | Градієнт", rarity: "Рідкісний спеціальний предмет", value: 35000, weight: 1, tier: 5 },
    { item: "Glock-18 | Місячне сяйво", rarity: "Mil-Spec", value: 55, weight: 6, tier: 0 },
    { item: "AWP | Азімов", rarity: "Covert", value: 6500, weight: 1, tier: 4 },
    { item: "M4A1-S | Дециматор", rarity: "Classified", value: 420, weight: 4, tier: 2 },
    { item: "Galil AR | Хроматична аберація", rarity: "Classified", value: 160, weight: 2, tier: 2 },
    { item: "M4A4 | Неонуар", rarity: "Covert", value: 1800, weight: 1, tier: 3 },
    { item: "M4A1-S | Гіперзвір", rarity: "Covert", value: 4200, weight: 1, tier: 4 },
    { item: "AK-47 | Червона лінія", rarity: "Classified", value: 700, weight: 2, tier: 2 },
    { item: "AWP | Бог червів", rarity: "Restricted", value: 90, weight: 5, tier: 1 },
    { item: "USP-S | Страж", rarity: "Restricted", value: 75, weight: 14, tier: 1 }
];
const skinImages = {
    "MP9 | Гора Фудзі": "https://cfdn.wiki.skin.club/6967a439-034b-47b7-a5cf-e6c2efbc5f48.png?dpr=2&policy=skin-main-lg",
    "P250 | Валентність": "https://stash.clash.gg/storage/img/skin_sideview/s564.png",
    "AK-47 | Елітне спорядження": "https://cdn.cs2locker.com/images/econ/default_generated/weapon_ak47_cu_ak47_mastery_light_png.png",
    "AWP | Фобос": "https://stash.clash.gg/storage/img/skin_sideview/s760.png",
    "USP-S | Неонуар": "https://ss.bitskins.com/33/337e322c468e4ea3ec107aa9f6c29ed1-front.webp",
    "★ Ніж-боуї | Градієнт": "https://www.steamanalyst.com/api/pattern/images/wiki_wYJYQhj_large_preview.png",
    "Glock-18 | Місячне сяйво": "https://cdn.cs2.ad/cs2-skins/fb0397d6975db912c44ccca0105cd009.png",
    "AWP | Азімов": "https://cdn.cs2locker.com/images/econ/default_generated/weapon_awp_cu_awp_asimov_light_png.png",
    "M4A1-S | Дециматор": "https://cfdn.wiki.skin.club/skins/top200/M4A1-S/Decimator/Decimator0002.webp",
    "Galil AR | Хроматична аберація": "https://cfdn.wiki.skin.club/ac837e97-142d-49e4-81e8-29e948e0ea79.png?dpr=2&policy=skin-main-lg",
    "M4A4 | Неонуар": "https://skins.cash/blog/best-pink-skins-cs2/m4a4-neo-noir_hu_29136d7180b8f578.webp",
    "M4A1-S | Гіперзвір": "https://cfdn.wiki.skin.club/skins/top100/M4A1-S/Hyper%20Beast/Hyper%20Beast0004.webp?dpr=2&policy=skin-main-lg",
    "AK-47 | Червона лінія": "https://bloodycase.com/wp-content/uploads/2025/10/AK-47-_-Redline.webp",
    "AWP | Бог червів": "https://stash.clash.gg/storage/img/skin_sideview/s561.png",
    "USP-S | Страж": "https://cdn.csgoskins.gg/public/uih/products/aHR0cHM6Ly9jZG4uY3Nnb3NraW5zLmdnL3B1YmxpYy9pbWFnZXMvcHJvZHVjdHMvYjZlM2NjYThmYjNmZGM5NjNhNjNmZThhZmJhYjk5ZGMvYmFja3NpZGUucG5n/1500/auto/85/notrim/1a65e5fdf7f05ed63c078fd81800e775.png"
};
const englishSkinNames = {
    "MP9 | Гора Фудзі": "MP9 | Mount Fuji",
    "P250 | Валентність": "P250 | Valence",
    "AK-47 | Елітне спорядження": "AK-47 | Elite Build",
    "AWP | Фобос": "AWP | Phobos",
    "USP-S | Неонуар": "USP-S | Neo-Noir",
    "★ Ніж-боуї | Градієнт": "★ Bowie Knife | Fade",
    "Glock-18 | Місячне сяйво": "Glock-18 | Moonrise",
    "AWP | Азімов": "AWP | Asiimov",
    "M4A1-S | Дециматор": "M4A1-S | Decimator",
    "Galil AR | Хроматична аберація": "Galil AR | Chromatic Aberration",
    "M4A4 | Неонуар": "M4A4 | Neo-Noir",
    "M4A1-S | Гіперзвір": "M4A1-S | Hyper Beast",
    "AK-47 | Червона лінія": "AK-47 | Redline",
    "AWP | Бог червів": "AWP | Worm God",
    "USP-S | Страж": "USP-S | Guardian"
};
let officialSkinCatalogPromise;
const getOfficialSkinImage = (name) => {
    officialSkinCatalogPromise ??= fetch("https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins.json")
        .then((response) => response.ok ? response.json() : [])
        .catch(() => []);
    return officialSkinCatalogPromise.then((catalog) => {
        const englishName = englishSkinNames[name];
        const match = Array.isArray(catalog) && catalog.find((skin) => {
            const skinName = skin.name || skin.market_hash_name || "";
            return skinName === englishName || skinName.startsWith(`${englishName} (`);
        });
        return match?.image || null;
    });
};

const grid = document.querySelector("#shop-cases");
const balanceOutput = document.querySelector("#virtual-balance");
const authNote = document.querySelector("#shop-auth-note");
const shopStatus = document.querySelector("#shop-status");
const tabs = [...document.querySelectorAll("[role='tab']")];
const panels = tabs.map((tab) => document.querySelector(`#${tab.getAttribute("aria-controls")}`));
const inventoryList = document.querySelector("#inventory-list");
const inventoryCount = document.querySelector("#inventory-count");
const sourceSelect = document.querySelector("#upgrade-source");
const targetSelect = document.querySelector("#upgrade-target");
const chanceOutput = document.querySelector("#upgrade-chance");
const upgradeStatus = document.querySelector("#upgrade-status");
const upgradeWheel = document.querySelector("#upgrade-wheel");
const wheelRing = upgradeWheel.querySelector(".upgrade-wheel-ring");
const wheelPointer = upgradeWheel.querySelector(".upgrade-wheel-pointer");
const wheelPercent = document.querySelector("#upgrade-wheel-percent");
const wheelResult = document.querySelector("#upgrade-wheel-result");
const sourcePreview = document.querySelector("#upgrade-source-preview");
const targetPreview = document.querySelector("#upgrade-target-preview");
const dialog = document.querySelector("#drop-dialog");
const itemOutput = document.querySelector("#drop-item");
const itemNameOutput = document.querySelector("#drop-item-name");
const dropImage = document.querySelector("#drop-image");
const rarityOutput = document.querySelector("#drop-rarity");
const roulette = document.querySelector("#case-roulette");
const rouletteTrack = document.querySelector("#case-roulette-track");
let session = null;
let inventory = [];
let activePromo = null;
let promoCountdownTimer = null;
const promoForm = document.querySelector("#promo-form");
const promoInput = document.querySelector("#promo-code");
const promoStatus = document.querySelector("#promo-status");
const promoCountdown = document.querySelector("#promo-countdown");
const showPromoStatus = (message) => {
    const status = promoStatus || shopStatus;
    if (!status) return;
    status.textContent = message;
    status.hidden = false;
};
const stopPromoCountdown = () => {
    if (promoCountdownTimer !== null) window.clearInterval(promoCountdownTimer);
    promoCountdownTimer = null;
};
const updatePromoCountdown = () => {
    if (!activePromo) return false;
    if (!activePromo.expiresAt) {
        promoCountdown.textContent = `${activePromo.code} · безстроковий промокод`;
        promoCountdown.hidden = false;
        return false;
    }
    const remaining = new Date(activePromo.expiresAt).getTime() - Date.now();
    if (remaining <= 0) {
        const expiredCode = activePromo.code;
        activePromo = null;
        stopPromoCountdown();
        refreshCasePrices();
        promoCountdown.textContent = `${expiredCode} · строк дії завершився`;
        promoCountdown.hidden = false;
        showPromoStatus(`${expiredCode}: строк дії промокоду завершився.`);
        return false;
    }
    const totalSeconds = Math.floor(remaining / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const timeLeft = days
        ? `${days} д ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
        : `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    promoCountdown.textContent = `${activePromo.code} · до завершення: ${timeLeft}`;
    promoCountdown.hidden = false;
    return true;
};
const startPromoCountdown = () => {
    stopPromoCountdown();
    if (updatePromoCountdown()) promoCountdownTimer = window.setInterval(updatePromoCountdown, 1000);
};

const formatMoney = (amount) => `${Number(amount || 0).toFixed(2)} ₴`;
const itemCountLabel = (count) => {
    const lastTwo = count % 100;
    const last = count % 10;
    const noun = lastTwo >= 11 && lastTwo <= 14 ? "предметів" : last === 1 ? "предмет" : last >= 2 && last <= 4 ? "предмети" : "предметів";
    return `${count} ${noun}`;
};
const getCaseOdds = (caseData) => {
    const pool = caseData.dropPool ? drops.filter((drop) => caseData.dropPool.includes(drop.item)) : drops;
    const weightedDrops = pool.map((drop) => ({ drop, weight: drop.weight * (1 + caseData.rareBoost * drop.tier) }));
    const totalWeight = weightedDrops.reduce((sum, entry) => sum + entry.weight, 0);
    return weightedDrops.map(({ drop, weight }) => ({ drop, chance: weight / totalWeight * 100 }));
};
const setSkinImage = (image, name, fallback = null) => {
    const source = skinImages[name];
    image.dataset.skinName = name;
    image.dataset.fallbackTried = "false";
    image.onerror = () => {
        if (image.dataset.fallbackTried !== "true") {
            image.dataset.fallbackTried = "true";
            getOfficialSkinImage(name).then((officialImage) => {
                if (!officialImage || image.dataset.skinName !== name) {
                    image.hidden = true;
                    if (fallback) fallback.hidden = false;
                    return;
                }
                image.onerror = () => {
                    image.hidden = true;
                    if (fallback) fallback.hidden = false;
                };
                image.src = officialImage;
                image.hidden = false;
            });
            return;
        }
        image.hidden = true;
        if (fallback) fallback.hidden = false;
    };
    if (!source) {
        image.removeAttribute("src");
        image.hidden = true;
        if (fallback) fallback.hidden = false;
        return;
    }
    image.alt = name;
    image.src = source;
    image.hidden = false;
    if (fallback) fallback.hidden = true;
};

const api = async (action, body = {}) => {
    if (!session) throw new Error("Увійди в акаунт, щоб відкрити кейс.");
    let response;
    try {
        response = await fetch(`${STEAM_AUTH_URL}?action=${action}`, {
            method: "POST",
            headers: {
                apikey: SUPABASE_PUBLISHABLE_KEY,
                Authorization: `Bearer ${session.access_token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });
    } catch {
        const detail = action === "case_sell"
            ? "Перевір, що Edge Function steam-auth розгорнута з підтримкою case_sell і домен сайту доданий у SITE_URLS."
            : "Перевір підключення до Supabase та адресу сайту в SITE_URLS.";
        throw new Error(`Не вдалося зв'язатися із сервером. ${detail}`);
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Не вдалося виконати операцію.");
    return result;
};

const setBalance = (balance) => {
    balanceOutput.textContent = formatMoney(balance);
    document.dispatchEvent(new CustomEvent("account-balance-updated", { detail: { balance } }));
};

const startDropRoll = (caseName) => {
    const startedAt = performance.now();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    itemOutput.classList.remove("drop-reveal");
    itemOutput.classList.add("is-rolling");
    itemNameOutput.textContent = `Відкриваємо «${caseName}»…`;
    dropImage.hidden = true;
    rarityOutput.textContent = "Шукаємо твій дроп";
    rouletteTrack.replaceChildren();
    roulette.classList.add("is-preparing");
    dialog.showModal();
    return { startedAt, reducedMotion };
};

const finishDropRoll = async (roll, item, caseData, dropChance) => {
    const reducedMotion = roll.reducedMotion;
    const winningIndex = 36;
    const pool = caseData.dropPool ? drops.filter((drop) => caseData.dropPool.includes(drop.item)) : drops;
    const sequence = Array.from({ length: 44 }, (_, index) => index === winningIndex
        ? { item: item.item_name, rarity: item.rarity }
        : pool[Math.floor(Math.random() * pool.length)]);
    rouletteTrack.replaceChildren(...sequence.map((entry, index) => {
        const card = document.createElement("div");
        card.className = "case-roulette-card";
        card.dataset.rarity = entry.rarity;
        if (index === winningIndex) card.classList.add("is-winning-card");
        const image = document.createElement("img");
        image.alt = "";
        image.loading = "eager";
        const imageFallback = document.createElement("b");
        imageFallback.className = "case-roulette-fallback";
        imageFallback.hidden = true;
        imageFallback.textContent = "🔫";
        const name = document.createElement("span");
        name.textContent = entry.item;
        setSkinImage(image, entry.item, imageFallback);
        card.append(image, imageFallback, name);
        return card;
    }));
    roulette.classList.remove("is-preparing");
    rouletteTrack.style.transform = "translateX(0px)";
    const winner = rouletteTrack.children[winningIndex];
    const targetX = roulette.clientWidth / 2 - winner.offsetLeft - winner.offsetWidth / 2;
    if (!reducedMotion) {
        const travel = rouletteTrack.animate(
            [{ transform: "translateX(0px)" }, { transform: `translateX(${targetX}px)` }],
            { duration: 5200, easing: "cubic-bezier(.08,.72,.12,1)", fill: "forwards" }
        );
        await travel.finished;
        rouletteTrack.style.transform = `translateX(${targetX}px)`;
        travel.cancel();
    } else {
        rouletteTrack.style.transform = `translateX(${targetX}px)`;
    }
    roulette.classList.add("has-winner");
    itemOutput.classList.remove("is-rolling");
    itemNameOutput.textContent = item.item_name;
    itemOutput.dataset.rarity = item.rarity;
    setSkinImage(dropImage, item.item_name);
    const chance = Number.isFinite(dropChance)
        ? dropChance
        : getCaseOdds(caseData).find((entry) => entry.drop.item === item.item_name)?.chance ?? 0;
    rarityOutput.textContent = `${item.rarity} · ${chance.toFixed(2)}% шанс · ${caseData.name} · ${formatMoney(item.item_value)}`;
    itemOutput.classList.add("drop-reveal");
};

const updateChance = () => {
    const source = inventory.find((entry) => entry.id === sourceSelect.value);
    const target = drops.find((entry) => entry.item === targetSelect.value);
    const setPreview = (element, item, emptyLabel) => {
        element.querySelector("span").textContent = item?.item_name ?? item?.item ?? emptyLabel;
        element.querySelector("small").textContent = item ? formatMoney(item.item_value ?? item.value) : "—";
        element.dataset.rarity = item?.rarity ?? "";
        setSkinImage(element.querySelector("img"), item?.item_name ?? item?.item, element.querySelector("b"));
    };
    setPreview(sourcePreview, source, "Обери предмет");
    setPreview(targetPreview, target, "Обери ціль");
    if (!source || !target) {
        chanceOutput.textContent = "Шанс успіху: —";
        wheelPercent.textContent = "—%";
        wheelResult.textContent = "ОБЕРИ ПРЕДМЕТИ";
        upgradeWheel.style.setProperty("--chance-angle", "0deg");
        upgradeWheel.setAttribute("aria-label", "Шанс апгрейду: обери предмети");
        return;
    }
    if (target.value <= Number(source.item_value)) {
        chanceOutput.textContent = "Ціль має бути дорожчою за вибраний предмет.";
        wheelPercent.textContent = "0%";
        wheelResult.textContent = "ЦІЛЬ ЗАДЕШЕВА";
        upgradeWheel.style.setProperty("--chance-angle", "0deg");
        upgradeWheel.setAttribute("aria-label", "Ціль має бути дорожчою за вибраний предмет");
        return;
    }
    const chance = Math.min(85, Math.max(3, Math.floor((Number(source.item_value) / target.value) * 90)));
    wheelPercent.textContent = `${chance}%`;
    wheelResult.textContent = "ШАНС УСПІХУ";
    upgradeWheel.style.setProperty("--chance-angle", `${chance * 3.6}deg`);
    upgradeWheel.setAttribute("aria-label", `Шанс апгрейду: ${chance}%`);
    chanceOutput.textContent = `Шанс успіху: ${chance}% · У разі невдачі предмет буде втрачено`;
};

const renderInventory = () => {
    inventoryCount.textContent = itemCountLabel(inventory.length);
    document.querySelector("#tab-inventory-count").textContent = inventory.length;
    inventoryList.replaceChildren();
    if (!inventory.length) {
        const empty = document.createElement("p");
        empty.className = "inventory-empty";
        empty.textContent = "Інвентар порожній. Відкрий кейс, щоб отримати перший предмет.";
        inventoryList.append(empty);
    } else {
        inventory.forEach((entry) => {
            const item = document.createElement("article");
            item.className = "inventory-item";
            const name = document.createElement("strong");
            name.textContent = entry.item_name;
            name.dataset.rarity = entry.rarity;
            const image = document.createElement("img");
            image.className = "inventory-item-image";
            image.alt = entry.item_name;
            image.loading = "lazy";
            const imageFallback = document.createElement("b");
            imageFallback.className = "inventory-item-fallback";
            imageFallback.setAttribute("aria-hidden", "true");
            imageFallback.hidden = true;
            imageFallback.textContent = "🔫";
            setSkinImage(image, entry.item_name);
            image.addEventListener("error", () => { imageFallback.hidden = false; }, { once: true });
            image.addEventListener("load", () => { imageFallback.hidden = true; });
            const rarity = document.createElement("span");
            rarity.textContent = entry.rarity;
            const value = document.createElement("b");
            value.textContent = formatMoney(entry.item_value);
            const sellButton = document.createElement("button");
            sellButton.className = "inventory-sell-button";
            sellButton.type = "button";
            sellButton.textContent = `Продати за ${formatMoney(entry.item_value)}`;
            sellButton.addEventListener("click", async () => {
                sellButton.disabled = true;
                try {
                    const sale = await api("case_sell", { itemId: entry.id });
                    inventory = inventory.filter((ownedItem) => ownedItem.id !== entry.id);
                    setBalance(sale.balance);
                    renderInventory();
                    shopStatus.textContent = `${entry.item_name} продано за ${formatMoney(sale.soldValue)}.`;
                    shopStatus.hidden = false;
                } catch (error) {
                    sellButton.disabled = false;
                    shopStatus.textContent = error instanceof Error ? error.message : String(error);
                    shopStatus.hidden = false;
                }
            });
            item.append(image, imageFallback, name, rarity, value, sellButton);
            inventoryList.append(item);
        });
    }

    const priorSource = sourceSelect.value;
    sourceSelect.replaceChildren(new Option("Обери предмет", ""));
    inventory.forEach((entry) => sourceSelect.add(new Option(`${entry.item_name} · ${formatMoney(entry.item_value)}`, entry.id)));
    if (inventory.some((entry) => entry.id === priorSource)) sourceSelect.value = priorSource;
    const priorTarget = targetSelect.value;
    targetSelect.replaceChildren(new Option("Обери ціль", ""));
    drops.forEach((entry) => targetSelect.add(new Option(`${entry.item} · ${formatMoney(entry.value)}`, entry.item)));
    if (drops.some((entry) => entry.item === priorTarget)) targetSelect.value = priorTarget;
    updateChance();
};

const activateTab = (tab, moveFocus = false) => {
    tabs.forEach((candidate, index) => {
        const selected = candidate === tab;
        candidate.setAttribute("aria-selected", String(selected));
        candidate.tabIndex = selected ? 0 : -1;
        panels[index].hidden = !selected;
    });
    if (moveFocus) tab.focus();
};

tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab));
    tab.addEventListener("keydown", (event) => {
        let nextIndex = index;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;
        else return;
        event.preventDefault();
        activateTab(tabs[nextIndex], true);
    });
});

const refreshAccount = async () => {
    const result = await api("inventory");
    inventory = result.items;
    setBalance(result.balance);
    renderInventory();
};

const renderCases = () => {
    grid.replaceChildren();
    cases.forEach((caseData, index) => {
    const card = document.createElement("article");
    card.className = `shop-case accent-${caseData.accent} case-card-enter`;
    card.dataset.caseId = caseData.id;
    card.style.setProperty("--card-delay", `${index * 70}ms`);
    const caseVisual = caseData.caseImage
        ? `<img class="case-cover" src="${caseData.caseImage}" alt="${caseData.name}" loading="lazy" referrerpolicy="no-referrer">`
        : `<div class="shop-case-box"><i></i><b>${caseData.mark}</b><span>${caseData.theme}</span></div>`;
    card.innerHTML = `
        <div class="shop-case-art" aria-hidden="true">
            <span class="case-art-code">NC / ${String(index + 1).padStart(3, "0")}</span>
            ${caseVisual}
            <span class="case-art-star">${caseData.mark}</span>
            <span class="case-art-caption">NA1ZELCASE · SERIES ${String(index + 1).padStart(2, "0")}</span>
        </div>
        <div class="shop-case-info">
            <div class="shop-case-meta"><span>КОЛЕКЦІЯ ${String(index + 1).padStart(2, "0")}</span><span class="case-coming">КЕЙС</span></div>
            <h2>${caseData.name}</h2>
            <p>${caseData.description}</p>
            <div class="shop-case-bottom"><span class="case-price" data-base-price="${caseData.price}">${formatMoney(caseData.price)}</span><button type="button" class="open-case">Відкрити кейс</button></div>
            <details class="case-odds"><summary>Шанси випадіння</summary><ul>${getCaseOdds(caseData).map(({ drop, chance }) => `<li><span>${drop.item}</span><b>${chance.toFixed(2)}%</b></li>`).join("")}</ul></details>
        </div>`;
    const button = card.querySelector(".open-case");
    const cover = card.querySelector(".case-cover");
    if (cover) {
        cover.addEventListener("error", () => {
            const fallback = document.createElement("div");
            fallback.className = "shop-case-box";
            fallback.innerHTML = `<i></i><b>${caseData.mark}</b><span>${caseData.theme}</span>`;
            cover.replaceWith(fallback);
        }, { once: true });
    }
    button.addEventListener("click", async () => {
        button.disabled = true;
        upgradeStatus.hidden = true;
        shopStatus.hidden = true;
        const roll = startDropRoll(caseData.name);
        try {
            const result = await api("case_open", { caseId: caseData.id, promoCode: activePromo?.code ?? null });
            setBalance(result.balance);
            inventory.unshift(result.item);
            renderInventory();
            if (activePromo && result.discountPercent > 0) {
                showPromoStatus(`${activePromo.code} застосовано: знижка ${result.discountPercent}%. Списано ${formatMoney(result.finalPrice)}.`);
                activePromo = null;
                stopPromoCountdown();
                promoCountdown.hidden = true;
                refreshCasePrices();
            }
            await finishDropRoll(roll, result.item, caseData, result.dropChance);
            shopStatus.hidden = true;
        } catch (error) {
            if (dialog.open) dialog.close();
            shopStatus.textContent = error instanceof Error ? error.message : String(error);
            shopStatus.hidden = false;
        } finally {
            button.disabled = false;
        }
    });
    grid.append(card);
    });
};

const loadPublicCatalog = async () => {
    const response = await fetch(`${STEAM_AUTH_URL}?action=shop_catalog`, {
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY }
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Не вдалося завантажити каталог.");
    if (!Array.isArray(result.cases) || !Array.isArray(result.drops) || !result.cases.length || !result.drops.length) {
        throw new Error("Каталог порожній або має некоректний формат.");
    }
    cases = result.cases;
    drops = result.drops;
    result.drops.forEach((drop) => {
        if (drop.imageUrl) skinImages[drop.item] = drop.imageUrl;
    });
};

const refreshCasePrices = () => {
    document.querySelectorAll(".shop-case[data-case-id]").forEach((card) => {
        const caseData = cases.find((entry) => entry.id === card.dataset.caseId);
        const priceElement = card.querySelector(".case-price");
        if (!caseData || !priceElement) return;
        if (!activePromo) {
            priceElement.textContent = formatMoney(caseData.price);
            return;
        }
        const discounted = Math.round(caseData.price * (100 - activePromo.discountPercent)) / 100;
        priceElement.innerHTML = `<del>${formatMoney(caseData.price)}</del><strong>${formatMoney(discounted)}</strong>`;
    });
};

promoForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = promoForm.querySelector("button[type='submit']");
    const code = promoInput.value.trim().toUpperCase();
    if (!code) {
        showPromoStatus("Введи промокод.");
        return;
    }
    button.disabled = true;
    try {
        const result = await api("promo_apply", { code });
        if (result.promoType === "balance_bonus") {
            setBalance(result.balance);
            showPromoStatus(`${result.code}: нараховано ${formatMoney(result.bonusAmount)}. Баланс: ${formatMoney(result.balance)}.`);
            promoInput.value = "";
            return;
        }
        activePromo = { code: result.code, discountPercent: result.discountPercent, expiresAt: result.expiresAt };
        startPromoCountdown();
        refreshCasePrices();
    } catch (error) {
        showPromoStatus(error instanceof Error ? error.message : String(error));
    } finally {
        button.disabled = false;
    }
});

sourceSelect.addEventListener("change", updateChance);
targetSelect.addEventListener("change", updateChance);
document.querySelector("#upgrade-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = document.querySelector("#upgrade-button");
    const section = document.querySelector(".upgrade-section");
    const source = inventory.find((entry) => entry.id === sourceSelect.value);
    const target = drops.find((entry) => entry.item === targetSelect.value);
    if (!source || !target || target.value <= Number(source.item_value)) {
        upgradeStatus.textContent = "Обери свій предмет і ціль, дорожчу за нього.";
        upgradeStatus.hidden = false;
        return;
    }
    button.disabled = true;
    section.classList.remove("upgrade-success", "upgrade-failed");
    upgradeWheel.classList.remove("upgrade-success", "upgrade-failed");
    upgradeWheel.classList.add("is-spinning");
    wheelRing.style.transform = "";
    wheelPointer.style.transform = "";
    wheelResult.textContent = "КРУТИМО…";
    upgradeStatus.hidden = true;
    const startedAt = performance.now();
    try {
        const result = await api("case_upgrade", { itemId: sourceSelect.value, targetItem: targetSelect.value });
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const waitForAnimation = reducedMotion ? 0 : Math.max(0, 3000 - (performance.now() - startedAt));
        await new Promise((resolve) => window.setTimeout(resolve, waitForAnimation));
        const spinningTransform = getComputedStyle(wheelPointer).transform;
        upgradeWheel.classList.remove("is-spinning");
        section.classList.remove("is-upgrading");
        section.classList.add(result.success ? "upgrade-success" : "upgrade-failed");
        upgradeWheel.classList.add(result.success ? "upgrade-success" : "upgrade-failed");
        wheelResult.textContent = result.success ? "ВИГРАШ!" : "НЕВДАЧА";
        if (!reducedMotion) {
            const matrix = new DOMMatrixReadOnly(spinningTransform === "none" ? undefined : spinningTransform);
            const currentAngle = (Math.atan2(matrix.b, matrix.a) * 180 / Math.PI + 360) % 360;
            wheelPointer.style.transform = `rotate(${currentAngle}deg)`;
            const resultRoll = Number.isFinite(result.roll)
                ? result.roll
                : result.success ? result.chance / 2 : (result.chance + 100) / 2;
            const targetAngle = resultRoll * 3.6;
            const finalAngle = targetAngle + 360 * Math.ceil((currentAngle + 720 - targetAngle) / 360);
            const settle = wheelPointer.animate(
                [{ transform: `rotate(${currentAngle}deg)` }, { transform: `rotate(${finalAngle}deg)` }],
                { duration: 2400, easing: "cubic-bezier(.08,.72,.12,1)", fill: "forwards" }
            );
            await settle.finished;
            wheelPointer.style.transform = `rotate(${targetAngle}deg)`;
            settle.cancel();
        } else {
            wheelPointer.style.transform = result.success ? "rotate(0deg)" : "rotate(180deg)";
        }
        upgradeStatus.textContent = result.success
            ? `Успіх (${result.chance}%)! Ти отримав: ${result.item.item_name}.`
            : `Не пощастило (${result.chance}%) — предмет втрачено.`;
        upgradeStatus.hidden = false;
        await refreshAccount();
    } catch (error) {
        upgradeWheel.classList.remove("is-spinning");
        wheelResult.textContent = "ПОМИЛКА";
        section.classList.remove("is-upgrading");
        upgradeStatus.textContent = error instanceof Error ? error.message : String(error);
        upgradeStatus.hidden = false;
    } finally {
        upgradeWheel.classList.remove("is-spinning");
        button.disabled = false;
    }
});

document.querySelector("#drop-again").addEventListener("click", () => dialog.close());

const start = async () => {
    try {
        await loadPublicCatalog();
    } catch (catalogError) {
        shopStatus.textContent = catalogError instanceof Error ? catalogError.message : String(catalogError);
        shopStatus.hidden = false;
    }
    renderCases();
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    session = data.session;
    if (!session) {
        balanceOutput.textContent = "Увійди в акаунт";
        authNote.innerHTML = 'Щоб платити з балансу, <a href="profil.html">увійди або створи акаунт</a>.';
        inventory = [];
        renderInventory();
        return;
    }
    authNote.textContent = "Вартість кейсу буде списано з балансу акаунта.";
    await refreshAccount();
};

start().catch((error) => {
    balanceOutput.textContent = "Не вдалося завантажити";
    authNote.textContent = error instanceof Error ? error.message : String(error);
});
