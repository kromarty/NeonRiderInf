(() => {
    const bikes = [
        { name: 'PHANTOM X', type: 'СТАРТОВЫЙ', color: '#34e9ff', cost: 0, speed: 1 },
        { name: 'VOLT R', type: 'СПОРТ', color: '#ff3b9d', cost: 500, speed: 1.08 },
        { name: 'NOVA GT', type: 'ГРАН-ТУРИЗМО', color: '#b5ff3b', cost: 1100, speed: 1.14 },
        { name: 'CYBER 9', type: 'ЭКСПЕРИМЕНТ', color: '#a184ff', cost: 2200, speed: 1.21 },
        { name: 'ECLIPSE', type: 'ПРОТОТИП', color: '#ffb547', cost: 4000, speed: 1.3 }
    ];
    const locations = [
        { name: 'НЕОН-СИТИ', subtitle: 'Город никогда не спит', sky: '#100d33', glow: '#ef43ff', cost: 0 },
        { name: 'ДОЖДЛИВЫЙ СЕКТОР', subtitle: 'Скользкие улицы. Больше риска.', sky: '#0a2234', glow: '#35dcff', cost: 300 },
        { name: 'ПЛАЗМЕННЫЙ ПОРТ', subtitle: 'Грузовые платформы и огни', sky: '#28102e', glow: '#ff5e7a', cost: 700 },
        { name: 'ОРБИТАЛЬНАЯ ТРАССА', subtitle: 'На высоте 900 метров', sky: '#101b3c', glow: '#8a8dff', cost: 1300 },
        { name: 'ПУСТОШЬ 2088', subtitle: 'Последний рубеж', sky: '#302015', glow: '#ffc05c', cost: 2200 }
    ];
    const skinColors = ['#34e9ff', '#ff3b9d', '#b5ff3b', '#a184ff', '#ffb547'];
    const skins = Array.from({ length: 20 }, (_, i) => ({
        name: ['ION', 'PULSE', 'GHOST', 'FLARE'][i % 4] + ' ' + String(i + 1).padStart(2, '0'),
        color: skinColors[i % skinColors.length], cost: i < 2 ? 0 : 150 + Math.floor(i / 2) * 90
    }));
    const defaults = {
        credits: 0, best: 0, bike: 0, location: 0, skin: 0,
        ownedBikes: [0], ownedLocations: [0], ownedSkins: [0, 1], sound: false,
        onboarded: false, runs: 0
    };
    let data;
    try { data = { ...defaults, ...JSON.parse(localStorage.getItem('neon-rider-save') || '{}') }; }
    catch { data = { ...defaults }; }
    const save = () => localStorage.setItem('neon-rider-save', JSON.stringify(data));
    let screen = 'menu';
    let canvas, ctx, raf = 0, lastFrame = 0, lastUi = 0;
    const carColors = ['#ff4c94', '#5b7dff', '#ffb443'];
    const crashDuration = 0.72;
    let playerLane = 1, visualLane = 1, elapsed = 0, distance = 0, runCredits = 0, score = 0, speed = 0.31;
    let spawnTimer = 0, objects = [], cityOffset = 0, roadOffset = 0, hitFlash = 0;
    let crashTime = 0, sparks = [];
    let pointerStart = null, audioContext = null;
    const getRoot = () => document.getElementById('neon-app');
    const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

    function setScreen(next) {
        screen = next;
        render();
        if (next === 'game') startLoop();
        else cancelAnimationFrame(raf);
    }

    function header(title, subtitle = '') {
        return `<header class="topbar"><button class="icon-btn" data-action="back" aria-label="Назад">←</button><div class="topbar-title">${title}<small>${subtitle}</small></div><div class="wallet">✦ ${data.credits.toLocaleString('ru-RU')}</div></header>`;
    }

    function menuView() {
        const ride = bikes[data.bike];
        return `<main class="home-screen">
            <div class="home-top"><div class="brand-mark"><span class="brand-icon">N</span><span>NEON<span class="brand-light">RIDER</span><small>INFINITY // 2088</small></span></div><button class="icon-btn settings-shortcut" data-action="settings" aria-label="Настройки">⚙</button></div>
            <section class="hero"><div class="hero-grid"></div><div class="hero-copy"><span class="eyebrow"><i></i> БЕСКОНЕЧНЫЙ ЗАЕЗД</span><h1>ПРОРВИСЬ<br>СКВОЗЬ <em>НОЧЬ</em></h1><p>Город не прощает ошибок.<br>Твоя дорога начинается здесь.</p><div class="hero-stats"><div><b>${data.best.toLocaleString('ru-RU')}</b><small>ЛУЧШИЙ ЗАЕЗД</small></div><span class="stat-divider"></span><div><b>${data.credits.toLocaleString('ru-RU')}</b><small>КРЕДИТЫ</small></div></div></div><div class="hero-bike" style="--bike-color:${ride.color}"><div class="bike-aura"></div><div class="bike-art"><span class="bike-light"></span><span class="bike-body"></span><span class="bike-wheel wheel-a"></span><span class="bike-wheel wheel-b"></span></div><span class="bike-name">${ride.name}</span></div><div class="hero-scan"></div></section>
            <button class="primary-btn start-btn" data-action="play"><span>НА СТАРТ</span><b>→</b></button>
            <section class="quick-cards"><button class="quick-card" data-action="garage"><span class="quick-icon">◈</span><span><b>ГАРАЖ</b><small>${ride.name} · ${data.ownedBikes.length}/5</small></span><i>↗</i></button><button class="quick-card" data-action="shop"><span class="quick-icon pink">✦</span><span><b>МАГАЗИН</b><small>Скины и апгрейды</small></span><i>↗</i></button></section>
            <div class="location-strip"><span class="location-dot"></span><span>ТЕКУЩАЯ ЛОКАЦИЯ</span><b>${locations[data.location].name}</b><button data-action="locations">ИЗМЕНИТЬ ↗</button></div>
            <footer class="home-footer"><span>© 2088 NEON RIDER DIVISION</span><span>SECTOR 07 — ${String(data.runs).padStart(2, '0')} ЗАЕЗДОВ</span></footer>
            ${!data.onboarded ? onboardingView() : ''}
        </main>`;
    }

    function onboardingView() {
        return `<div class="modal-backdrop" style="display: grid"><section class="modal onboarding"><div class="modal-symbol">✦</div><span class="eyebrow">ПЕРВЫЙ ЗАПУСК · ПИЛОТ</span><h2>ТВОЙ ГОРОД.<br><em>ТВОИ ПРАВИЛА.</em></h2><p>Удерживай полосу, уворачивайся от трафика и собирай кредиты. Каждые 30 секунд скорость и плотность препятствий растут.</p><div class="onboarding-controls"><span>← / →</span><small>КЛАВИШИ ИЛИ СВАЙПЫ</small></div><button class="primary-btn" data-action="onboard">ПОГНАЛИ <b>→</b></button></section></div>`;
    }

    function garageView() {
        const bikeIndex = data.pendingBike ?? data.bike;
        const bike = bikes[bikeIndex];
        return `<main class="sub-screen">${header('ГАРАЖ', 'ВЫБЕРИ СВОЮ МАШИНУ')}<div class="garage-stage" style="--bike-color:${bike.color}"><div class="stage-ring"></div><div class="garage-bike bike-art"><span class="bike-light"></span><span class="bike-body"></span><span class="bike-wheel wheel-a"></span><span class="bike-wheel wheel-b"></span></div><div class="stage-label"><span>${bike.type}</span><b>${bike.name}</b></div></div><div class="spec-row"><div><small>МАКС. СКОРОСТЬ</small><span>${Math.round(220 * bike.speed)} <i>KM/H</i></span></div><div><small>УПРАВЛЕНИЕ</small><span>${'●'.repeat(Math.min(5, 3 + bikeIndex))}${'○'.repeat(Math.max(0, 2 - bikeIndex))}</span></div><div><small>КЛАСС</small><span>${['A', 'A+', 'S', 'S+', 'X'][bikeIndex]}</span></div></div><div class="section-heading"><span>ФЛОТ <small>0${data.ownedBikes.length} / 05</small></span><i>← ЛИСТАЙ →</i></div><div class="bike-list">${bikes.map((item, i) => `<button class="bike-card ${i === bikeIndex ? 'selected' : ''}" data-action="bike" data-id="${i}" style="--bike-color:${item.color}"><span class="mini-bike">◢</span><b>${item.name}</b><small>${data.ownedBikes.includes(i) ? item.type : `✦ ${item.cost}`}</small>${i === bikeIndex ? '<i class="selected-check">✓</i>' : ''}</button>`).join('')}</div>${bike.cost && !data.ownedBikes.includes(bikeIndex) ? `<button class="primary-btn" data-action="buy-bike">КУПИТЬ ЗА ✦ ${bike.cost.toLocaleString('ru-RU')} <b>→</b></button>` : `<button class="primary-btn" data-action="play">ВЫЕХАТЬ НА ТРАССУ <b>→</b></button>`}<button class="text-btn" data-action="locations">ВЫБРАТЬ ЛОКАЦИЮ <span>↗</span></button></main>`;
    }

    function shopView() {
        return `<main class="sub-screen">${header('АРХИВ', 'СКИНЫ И ЭКИПИРОВКА')}<section class="shop-banner"><span class="eyebrow">PERSONALIZE YOUR RIDE</span><h2>НЕОН — ЭТО<br><em>ТВОЙ СЛЕД.</em></h2><div class="skin-preview" style="--bike-color:${skinColors[data.skin % 5]}"><span>✦</span></div><small>20 СКИНОВ · СОБЕРИ СВОЙ СТИЛЬ</small></section><div class="section-heading"><span>КОЛЛЕКЦИЯ <small>${data.ownedSkins.length} / 20</small></span><i>СКИНЫ</i></div><div class="skin-grid">${skins.map((skin, i) => `<button class="skin-card ${i === data.skin ? 'selected' : ''}" data-action="skin" data-id="${i}" style="--skin-color:${skin.color}"><span class="skin-orb">✦</span><b>${skin.name}</b><small>${data.ownedSkins.includes(i) ? (i === data.skin ? 'ЭКИПИРОВАНО' : 'В КОЛЛЕКЦИИ') : `✦ ${skin.cost}`}</small></button>`).join('')}</div><div class="shop-note">Кредиты можно заработать в каждом заезде.<br>Видео-бонусы появятся в одной из следующих версий.</div></main>`;
    }

    function locationsView() {
        return `<main class="sub-screen">${header('СЕКТОРЫ', 'ПЯТЬ МИРОВ — ОДНА ТРАССА')}<div class="location-list">${locations.map((place, i) => `<button class="location-card ${i === data.location ? 'selected' : ''}" data-action="location" data-id="${i}" style="--place-color:${place.glow};--place-sky:${place.sky}"><span class="place-number">0${i + 1}</span><span class="place-art"><i></i><i></i><i></i><i></i><b>◈</b></span><span class="place-copy"><b>${place.name}</b><small>${place.subtitle}</small></span><span class="place-status">${data.ownedLocations.includes(i) ? (i === data.location ? 'ВЫБРАНО' : 'ОТКРЫТО') : `✦ ${place.cost}`}</span></button>`).join('')}</div><div class="shop-note">Новые секторы открываются за кредиты, собранные в заездах.</div></main>`;
    }

    function settingsView() {
        return `<main class="sub-screen">${header('НАСТРОЙКИ', 'НАСТРОЙ СВОЙ ЗАЕЗД')}<section class="settings-group"><div class="settings-row"><span><b>ЗВУКОВЫЕ ЭФФЕКТЫ</b><small>Короткие синтезированные сигналы</small></span><button class="toggle ${data.sound ? 'on' : ''}" data-action="sound" aria-label="Переключить звук"><i></i></button></div><div class="settings-row"><span><b>УПРАВЛЕНИЕ</b><small>Свайпы по экрану или кнопки на трассе</small></span><span class="settings-value">СВАЙП / ◀ ▶</span></div><div class="settings-row"><span><b>ПРОГРЕСС</b><small>Лучший результат · ${data.best.toLocaleString('ru-RU')} м</small></span><span class="settings-value">${data.credits.toLocaleString('ru-RU')} ✦</span></div></section><section class="about-card"><span class="eyebrow">NEON RIDER INFINITY</span><p>Оригинальная графика и синтезированные звуковые эффекты. Сторонние ассеты не используются.</p><small>ПРОТОТИП · V0.1.0</small></section><button class="text-btn" data-action="reset">СБРОСИТЬ РЕКОРД И ПРОГРЕСС <span>↻</span></button></main>`;
    }

    function gameView() {
        return `<main class="game-screen"><canvas id="race-canvas" aria-label="Неоновая гоночная трасса"></canvas><div class="game-vignette"></div><div class="game-hud"><div class="hud-top"><div class="hud-distance"><small>ДИСТАНЦИЯ</small><b id="hud-score">000000</b><span>МЕТРОВ</span></div><div class="hud-center"><span class="speed-pulse"></span><small>СКОРОСТЬ</small><b id="hud-speed">218 <i>KM/H</i></b><span id="hud-zone">СЕКТОР 01 · СТАБИЛЬНО</span></div><button class="pause-btn" data-action="pause" aria-label="Пауза">Ⅱ</button></div><div class="hud-bottom"><div class="run-credit">✦ <b id="hud-credits">0</b><small>КРЕДИТЫ</small></div><span class="swipe-tip">СВАЙП ДЛЯ МАНЁВРА</span><div class="lane-dots"><i></i><i class="active"></i><i></i></div></div></div><div class="game-controls"><button data-action="left" aria-label="Влево">‹</button><button data-action="right" aria-label="Вправо">›</button></div></main>`;
    }

    function overlayView() {
        if (screen === 'pause') return `<div class="modal-backdrop" style="display: grid"><section class="modal"><span class="eyebrow">ЗАЕЗД ПРИОСТАНОВЛЕН</span><h2>ПЕРЕДЫШКА,<br><em>ПИЛОТ.</em></h2><p>Дистанция ${Math.floor(distance).toLocaleString('ru-RU')} м · собрано ✦ ${runCredits}</p><button class="primary-btn" data-action="resume">ПРОДОЛЖИТЬ <b>→</b></button><button class="text-btn" data-action="end-run">ЗАВЕРШИТЬ ЗАЕЗД <span>↗</span></button></section></div>`;
        return `<div class="modal-backdrop" style="display: grid"><section class="modal results-modal"><span class="eyebrow">${hitFlash ? 'СТОЛКНОВЕНИЕ' : 'ЗАЕЗД ЗАВЕРШЁН'}</span><h2>${Math.floor(distance).toLocaleString('ru-RU')}<em class="result-unit"> М</em></h2><p>${distance >= data.best ? 'НОВЫЙ ЛИЧНЫЙ РЕКОРД!' : 'НЕПЛОХОЙ ЗАЕЗД. ЕЩЁ ОДИН?'}</p><div class="results-stats"><span>СОБРАНО<strong>✦ ${runCredits}</strong></span><span>ЗАРАБОТАНО<strong>+${runCredits * 10} CR</strong></span></div><button class="primary-btn" data-action="claim">ЗАБРАТЬ КРЕДИТЫ <b>→</b></button><button class="text-btn" data-action="home">В ГЛАВНОЕ МЕНЮ <span>↗</span></button></section></div>`;
    }

    function render() {
        const root = getRoot();
        if (!root) return;
        if (screen === 'game' || screen === 'pause' || screen === 'over') {
            root.innerHTML = `${gameView()}${screen === 'game' ? '' : overlayView()}`;
            canvas = document.getElementById('race-canvas');
            if (canvas) { ctx = canvas.getContext('2d', { alpha: false }); resizeCanvas(); }
            return;
        }
        root.innerHTML = screen === 'menu' ? menuView() : screen === 'garage' ? garageView() : screen === 'shop' ? shopView() : screen === 'locations' ? locationsView() : settingsView();
    }

    function resizeCanvas() {
        if (!canvas || !ctx) return;
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        canvas.height = Math.max(1, Math.floor(rect.height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function beginRun() {
        playerLane = 1; visualLane = 1; elapsed = 0; distance = 0; runCredits = 0; score = 0; speed = 0.31;
        spawnTimer = 0; objects = []; hitFlash = 0; crashTime = 0; sparks = [];
        const sideLanes = [0, 2];
        const nearLane = sideLanes[Math.floor(Math.random() * sideLanes.length)];
        objects.push(
            { lane: Math.floor(Math.random() * 3), z: 0.08, type: 'car', color: carColors[0] },
            { lane: (nearLane + 1) % 3, z: 0.22, type: 'car', color: carColors[1] },
            { lane: nearLane, z: 0.36, type: 'car', color: carColors[2] },
            { lane: 1, z: 0.48, type: 'coin' },
            { lane: nearLane === 0 ? 2 : 0, z: 0.62, type: 'coin' }
        );
        data.runs++;
        save();
        setScreen('game');
        if (data.sound) beep(460, 0.12);
    }

    function moveLane(direction) {
        if (screen !== 'game') return;
        playerLane = clamp(playerLane + direction, 0, 2);
        updateLaneDots();
        if (data.sound) beep(direction < 0 ? 340 : 520, 0.055);
    }

    function updateLaneDots() {
        document.querySelectorAll('.lane-dots i').forEach((dot, i) => dot.classList.toggle('active', i === playerLane));
    }

    function spawnObject() {
        const lane = Math.floor(Math.random() * 3);
        objects.push({ lane, z: 0, type: Math.random() < 0.36 ? 'coin' : 'car', color: carColors[Math.floor(Math.random() * carColors.length)] });
        if (Math.random() < 0.24) objects.push({ lane: (lane + 1 + Math.floor(Math.random() * 2)) % 3, z: -0.02, type: 'coin' });
    }

    function startCrash() {
        screen = 'crash';
        crashTime = 0;
        hitFlash = 1;
        const sparkColors = ['#ff3b9d', '#34e9ff', '#ffe66b', '#ffffff'];
        sparks = Array.from({ length: 26 }, (_, i) => {
            const angle = (Math.PI * 2 * i) / 26 + (Math.random() - 0.5) * 0.35;
            const velocity = 90 + Math.random() * 260;
            return {
                x: (Math.random() - 0.5) * 18,
                y: (Math.random() - 0.5) * 18,
                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity - 75,
                size: 1.8 + Math.random() * 3.4,
                color: sparkColors[i % sparkColors.length]
            };
        });
        if (data.sound) beep(110, 0.26);
    }

    function startLoop() {
        cancelAnimationFrame(raf);
        lastFrame = performance.now();
        const frame = now => {
            const dt = Math.min(0.05, (now - lastFrame) / 1000);
            lastFrame = now;
            if (screen === 'crash') {
                crashTime += dt;
                const decel = Math.max(0, 1 - crashTime / crashDuration);
                roadOffset += dt * speed * 1100 * decel * 0.45;
                sparks.forEach(s => {
                    s.x += s.vx * dt;
                    s.y += s.vy * dt;
                    s.vy += 420 * dt;
                    s.vx *= Math.pow(0.25, dt);
                });
                drawScene();
                if (crashTime >= crashDuration) { endRun(true); return; }
                raf = requestAnimationFrame(frame);
                return;
            }
            if (screen !== 'game') return;
            elapsed += dt;
            visualLane += (playerLane - visualLane) * (1 - Math.exp(-16 * dt));
            if (Math.abs(playerLane - visualLane) < 0.002) visualLane = playerLane;
            const difficulty = Math.floor(elapsed / 30);
            speed = Math.min(0.67, 0.31 + difficulty * 0.035);
            distance += dt * (98 + difficulty * 9) * bikes[data.bike].speed;
            score = Math.floor(distance);
            cityOffset += dt * (16 + difficulty * 2);
            roadOffset += dt * speed * 1100;
            spawnTimer += dt;
            if (spawnTimer > Math.max(0.48, 1.32 - difficulty * 0.08)) { spawnTimer = 0; spawnObject(); }
            objects.forEach(item => item.z += dt * speed * (item.type === 'coin' ? 0.56 : 0.62));
            objects = objects.filter(item => item.z < 1.08);
            const collision = objects.find(item => item.type === 'car' && item.lane === playerLane && item.z > 0.84 && item.z < 0.94);
            const pickup = objects.filter(item => item.type === 'coin' && item.lane === playerLane && item.z > 0.84 && item.z < 0.95);
            if (pickup.length) { runCredits += pickup.length; objects = objects.filter(item => !pickup.includes(item)); if (data.sound) beep(840, 0.06); }
            if (collision) { startCrash(); drawScene(); raf = requestAnimationFrame(frame); return; }
            if (now - lastUi > 110) { updateHud(difficulty); lastUi = now; }
            drawScene();
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
    }

    function updateHud(difficulty) {
        const scoreNode = document.getElementById('hud-score');
        const speedNode = document.getElementById('hud-speed');
        const creditsNode = document.getElementById('hud-credits');
        const zoneNode = document.getElementById('hud-zone');
        if (scoreNode) scoreNode.textContent = String(score).padStart(6, '0');
        if (speedNode) speedNode.innerHTML = `${Math.round((218 + difficulty * 19) * bikes[data.bike].speed)} <i>KM/H</i>`;
        if (creditsNode) creditsNode.textContent = String(runCredits);
        if (zoneNode) zoneNode.textContent = `СЕКТОР 0${Math.min(5, difficulty + 1)} · ${difficulty ? 'ОПАСНОСТЬ +' + (difficulty * 10) + '%' : 'СТАБИЛЬНО'}`;
    }

    function drawScene() {
        if (!canvas || !ctx) return;
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        const place = locations[data.location], horizon = h * 0.39;
        const roadTop = w * 0.39, roadBottom = w * 1.12, center = w * 0.5;
        const shaking = screen === 'crash' && crashTime < 0.45;
        ctx.save();
        if (shaking) {
            const amp = (1 - crashTime / 0.45) * 11;
            ctx.translate(Math.sin(crashTime * 75) * amp, Math.cos(crashTime * 62) * amp * 0.7);
        }
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, place.sky); sky.addColorStop(0.52, '#0b0c1b'); sky.addColorStop(1, '#080910');
        ctx.fillStyle = sky; ctx.fillRect(-16, -16, w + 32, h + 32);
        ctx.fillStyle = place.glow; ctx.globalAlpha = 0.13; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.22, Math.min(w, h) * 0.18, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        drawCity(w, horizon, place);
        ctx.fillStyle = '#111321'; ctx.beginPath(); ctx.moveTo(center - roadTop / 2, horizon); ctx.lineTo(center + roadTop / 2, horizon); ctx.lineTo(center + roadBottom / 2, h); ctx.lineTo(center - roadBottom / 2, h); ctx.closePath(); ctx.fill();
        const edgeGlow = ctx.createLinearGradient(0, horizon, 0, h); edgeGlow.addColorStop(0, '#fa48e4'); edgeGlow.addColorStop(1, '#32e6ff');
        ctx.strokeStyle = edgeGlow; ctx.lineWidth = 2; ctx.shadowColor = place.glow; ctx.shadowBlur = 12;
        for (const sign of [-1, 1]) { ctx.beginPath(); ctx.moveTo(center + sign * roadTop / 2, horizon); ctx.lineTo(center + sign * roadBottom / 2, h); ctx.stroke(); }
        ctx.shadowBlur = 0;
        for (let lane = 1; lane <= 2; lane++) {
            const topX = center - roadTop / 2 + roadTop * lane / 3;
            const bottomX = center - roadBottom / 2 + roadBottom * lane / 3;
            for (let i = 0; i < 9; i++) {
                const t = ((i / 9 + (roadOffset * 0.0007) % 1) % 1);
                const fy = Math.pow(t, 1.65);
                const y = horizon + fy * (h - horizon);
                const x = topX + (bottomX - topX) * fy;
                const size = 1 + t * 5;
                ctx.fillStyle = `rgba(51,223,255,${0.2 + t * 0.6})`;
                ctx.fillRect(x - size / 2, y, size, size * (2 + t * 3));
            }
        }
        ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1;
        for (let i = 0; i < 8; i++) {
            const y = horizon + Math.pow(((i / 8 + (roadOffset * 0.0005) % 1) % 1), 2) * (h - horizon);
            ctx.beginPath(); ctx.moveTo(center - (roadTop / 2 + (roadBottom - roadTop) * (y - horizon) / (h - horizon) / 2), y); ctx.lineTo(center + (roadTop / 2 + (roadBottom - roadTop) * (y - horizon) / (h - horizon) / 2), y); ctx.stroke();
        }
        objects.slice().sort((a, b) => a.z - b.z).forEach(item => drawTrackObject(item, w, h, horizon, roadTop, roadBottom, center));
        drawPlayer(w, h, horizon, roadTop, roadBottom, center);
        if (screen === 'crash') drawCrashSparks(w, h, horizon, roadTop, roadBottom, center);
        ctx.restore();
        ctx.fillStyle = 'rgba(6,8,18,.18)'; ctx.fillRect(0, 0, w, h);
        if (screen === 'crash') drawCrashOverlay(w, h);
    }

    function drawCity(w, horizon, place) {
        const baseY = horizon + 3;
        for (let side = 0; side < 2; side++) {
            const direction = side === 0 ? -1 : 1;
            for (let i = 0; i < 10; i++) {
                const shift = (cityOffset * (i % 3 + 1) * 0.6) % (w * 0.22);
                const bw = w * (0.045 + (i % 4) * 0.015), bh = horizon * (0.2 + ((i * 13) % 9) / 14);
                const x = side === 0 ? ((i * w * 0.13 + shift) % (w * 0.6)) - bw : w - (((i * w * 0.13 + shift) % (w * 0.6)) - bw);
                const y = baseY - bh;
                ctx.fillStyle = i % 2 ? '#0d1026' : '#12122b'; ctx.fillRect(x, y, bw, bh);
                ctx.strokeStyle = i % 3 === 0 ? place.glow : '#25cfea'; ctx.globalAlpha = 0.22; ctx.lineWidth = 1;
                ctx.strokeRect(x + 2, y + 3, bw - 4, bh); ctx.globalAlpha = 1;
                ctx.fillStyle = i % 3 === 0 ? '#ff4ab0' : '#35e4ff'; ctx.globalAlpha = 0.5;
                const rows = Math.floor(bh / 15);
                for (let row = 0; row < rows; row++) for (let col = 0; col < Math.max(1, Math.floor(bw / 11)); col++) {
                    if ((row * 7 + col * 3 + i) % 4 === 0) ctx.fillRect(x + 4 + col * 10, y + 6 + row * 14, 3, 5);
                }
                ctx.globalAlpha = 1;
                if (i % 4 === 0) { ctx.strokeStyle = place.glow; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.moveTo(x + bw * 0.5, y); ctx.lineTo(x + bw * 0.5, y - 18); ctx.stroke(); ctx.globalAlpha = 1; }
            }
        }
        const haze = ctx.createLinearGradient(0, horizon - 26, 0, horizon + 8); haze.addColorStop(0, 'transparent'); haze.addColorStop(1, place.glow + '50'); ctx.fillStyle = haze; ctx.fillRect(0, horizon - 26, w, 36);
    }

    function lanePoint(lane, z, w, horizon, roadTop, roadBottom, center) {
        const t = clamp(z, 0, 1), fy = Math.pow(t, 1.65), roadW = roadTop + (roadBottom - roadTop) * fy;
        return { x: center - roadW / 2 + roadW * (lane + 0.5) / 3, y: horizon + fy * (canvas.clientHeight - horizon), scale: 0.15 + t * 1.3 };
    }

    function drawTrackObject(item, w, h, horizon, roadTop, roadBottom, center) {
        const p = lanePoint(item.lane, item.z, w, horizon, roadTop, roadBottom, center), s = p.scale;
        if (item.type === 'coin') {
            const r = 5 * s + 3; ctx.save(); ctx.shadowColor = '#ffe66b'; ctx.shadowBlur = 14 * s; ctx.strokeStyle = '#ffe66b'; ctx.lineWidth = Math.max(1.5, s * 2); ctx.beginPath(); ctx.ellipse(p.x, p.y - r * 2, r, r * 1.3, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#fff2a1'; ctx.font = `bold ${Math.max(8, r * 1.1)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('✦', p.x, p.y - r * 1.6); ctx.restore(); return;
        }
        const cw = 22 * s + 8, ch = 33 * s + 8, x = p.x - cw / 2, y = p.y - ch;
        ctx.save(); ctx.shadowColor = item.color; ctx.shadowBlur = 15 * s;
        ctx.fillStyle = item.color; ctx.beginPath(); ctx.moveTo(x + cw * .2, y); ctx.lineTo(x + cw * .8, y); ctx.lineTo(x + cw, y + ch); ctx.lineTo(x, y + ch); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = '#14172a'; ctx.beginPath(); ctx.moveTo(x + cw * .3, y + ch * .15); ctx.lineTo(x + cw * .7, y + ch * .15); ctx.lineTo(x + cw * .82, y + ch * .49); ctx.lineTo(x + cw * .18, y + ch * .49); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff435f'; ctx.fillRect(x + 2, y + ch * .76, cw * .22, ch * .08); ctx.fillRect(x + cw * .76, y + ch * .76, cw * .22, ch * .08); ctx.restore();
    }

    function playerPoint(w, h, horizon, roadTop, roadBottom, center) {
        const y = h * .82, fy = (y - horizon) / (h - horizon);
        const roadW = roadTop + (roadBottom - roadTop) * fy;
        return { x: center - roadW / 2 + roadW * (visualLane + 0.5) / 3, y, scale: Math.min(1, w / 390) };
    }

    function drawPlayer(w, h, horizon, roadTop, roadBottom, center) {
        const p = playerPoint(w, h, horizon, roadTop, roadBottom, center);
        const crashing = screen === 'crash';
        const crashFade = crashing ? Math.max(0, 1 - crashTime / crashDuration) : 1;
        const crashSpin = crashing ? Math.sin(crashTime * 36) * 0.28 * crashFade : 0;
        const lean = clamp((playerLane - visualLane) * 0.28, -0.32, 0.32) + crashSpin;
        const color = crashing ? '#ff3b9d' : skinColors[data.skin % skinColors.length];
        ctx.save(); ctx.translate(p.x, p.y + (crashing ? Math.sin(crashTime * 45) * 4 * crashFade : 0)); ctx.rotate(lean); ctx.scale(p.scale, p.scale);
        ctx.globalAlpha = crashing ? 0.35 + 0.65 * crashFade : 1;
        ctx.shadowColor = color; ctx.shadowBlur = crashing ? 34 : 25;
        ctx.fillStyle = '#101321'; ctx.beginPath(); ctx.moveTo(-20, 17); ctx.lineTo(-14, -20); ctx.lineTo(-8, -31); ctx.lineTo(8, -31); ctx.lineTo(14, -20); ctx.lineTo(20, 17); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = color; ctx.globalAlpha = (crashing ? 0.5 : 0.8); ctx.beginPath(); ctx.moveTo(-10, -20); ctx.lineTo(0, -29); ctx.lineTo(10, -20); ctx.lineTo(7, 5); ctx.lineTo(-7, 5); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = '#e9fcff'; ctx.fillRect(-6, -23, 12, 3); ctx.shadowBlur = 0; ctx.fillStyle = '#111'; ctx.fillRect(-17, 7, 5, 13); ctx.fillRect(12, 7, 5, 13);
        ctx.strokeStyle = '#43e7ff'; ctx.globalAlpha = .35; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-7, 23); ctx.lineTo(-14, 45); ctx.moveTo(7, 23); ctx.lineTo(14, 45); ctx.stroke(); ctx.restore();
    }

    function drawCrashSparks(w, h, horizon, roadTop, roadBottom, center) {
        const p = playerPoint(w, h, horizon, roadTop, roadBottom, center);
        const progress = clamp(crashTime / crashDuration, 0, 1);
        const alpha = 1 - progress;
        ctx.save();
        ctx.translate(p.x, p.y);
        for (let ring = 0; ring < 2; ring++) {
            const radius = (18 + progress * (110 + ring * 45)) * p.scale;
            ctx.strokeStyle = ring === 0 ? '#ff3b9d' : '#34e9ff';
            ctx.globalAlpha = alpha * (0.75 - ring * 0.25);
            ctx.lineWidth = (3 - ring) * (1 - progress * 0.6);
            ctx.shadowColor = ctx.strokeStyle;
            ctx.shadowBlur = 16;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
        sparks.forEach(s => {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = s.color;
            ctx.shadowColor = s.color;
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(s.x * p.scale, s.y * p.scale, s.size * p.scale, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    }

    function drawCrashOverlay(w, h) {
        const pinkFlash = Math.max(0, 1 - crashTime / 0.42);
        const coreFlash = Math.max(0, 1 - crashTime / 0.14);
        if (pinkFlash > 0) {
            ctx.fillStyle = `rgba(255, 59, 157, ${(pinkFlash * 0.32).toFixed(3)})`;
            ctx.fillRect(0, 0, w, h);
        }
        if (coreFlash > 0) {
            ctx.fillStyle = `rgba(255, 240, 250, ${(coreFlash * 0.28).toFixed(3)})`;
            ctx.fillRect(0, 0, w, h);
        }
    }

    function endRun(collided) {
        hitFlash = collided ? 1 : 0;
        data.best = Math.max(data.best, Math.floor(distance));
        save();
        setScreen('over');
    }

    function beep(frequency, duration) {
        try {
            audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
            oscillator.type = 'triangle'; oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0.06, audioContext.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
            oscillator.connect(gain); gain.connect(audioContext.destination); oscillator.start(); oscillator.stop(audioContext.currentTime + duration);
        } catch { /* Audio is optional when unavailable or blocked by the platform. */ }
    }

    function buy(collection, id, key, cost) {
        if (data[key].includes(id)) { data[collection] = id; if (collection === 'bike') delete data.pendingBike; save(); render(); return; }
        if (data.credits < cost) { showToast('НЕДОСТАТОЧНО КРЕДИТОВ'); return; }
        data.credits -= cost; data[key].push(id); data[collection] = id; if (collection === 'bike') delete data.pendingBike; save(); render(); showToast('ДОБАВЛЕНО В КОЛЛЕКЦИЮ');
    }

    function showToast(message) {
    const root = getRoot(); if (!root) return;
    // остальное без изменений
}

    function handleAction(button) {
        const action = button.dataset.action;
        if (action === 'play') beginRun();
        else if (action === 'garage') setScreen('garage');
        else if (action === 'shop') setScreen('shop');
        else if (action === 'locations') setScreen('locations');
        else if (action === 'settings') setScreen('settings');
        else if (action === 'back') setScreen('menu');
        else if (action === 'onboard') { data.onboarded = true; save(); render(); }
        else if (action === 'bike') { const id = Number(button.dataset.id); if (data.ownedBikes.includes(id)) { data.bike = id; delete data.pendingBike; save(); render(); } else { data.pendingBike = id; render(); } }
        else if (action === 'buy-bike') { const id = data.pendingBike ?? data.bike; buy('bike', id, 'ownedBikes', bikes[id].cost); }
        else if (action === 'skin') buy('skin', Number(button.dataset.id), 'ownedSkins', skins[Number(button.dataset.id)].cost);
        else if (action === 'location') buy('location', Number(button.dataset.id), 'ownedLocations', locations[Number(button.dataset.id)].cost);
        else if (action === 'sound') { data.sound = !data.sound; save(); render(); if (data.sound) beep(600, .07); }
        else if (action === 'pause' && screen === 'game') setScreen('pause');
        else if (action === 'resume') { setScreen('game'); }
        else if (action === 'end-run') endRun(false);
        else if (action === 'claim') { data.credits += runCredits * 10; save(); setScreen('menu'); }
        else if (action === 'home') setScreen('menu');
        else if (action === 'left') moveLane(-1);
        else if (action === 'right') moveLane(1);
        else if (action === 'reset') { if (window.confirm('Сбросить кредиты, рекорд и коллекцию?')) { localStorage.removeItem('neon-rider-save'); location.reload(); } }
    }

    let initialized = false;

    function init() {
        if (initialized) return;
        const root = getRoot();
        if (!root) { setTimeout(init, 100); return; }
        initialized = true;

        // Инициализация canvas
        canvas = document.getElementById('race-canvas');
        if (canvas) { ctx = canvas.getContext('2d', { alpha: false }); resizeCanvas(); }

        document.addEventListener('click', event => {
            const button = event.target.closest('#neon-app [data-action]');
            if (button) handleAction(button);
        });

        // Клавиатурное управление
        document.addEventListener('keydown', event => {
            if (screen !== 'game') return;
            if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
                moveLane(-1);
                event.preventDefault();
            } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
                moveLane(1);
                event.preventDefault();
            }
        });

        const swipeThreshold = 24;

        document.addEventListener('pointerdown', event => {
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            if (!event.target.closest('#neon-app') || event.target.closest('.game-controls, button, .modal')) return;
            pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }, { passive: true });

        document.addEventListener('pointerup', event => {
            if (!pointerStart || event.pointerId !== pointerStart.id) return;
            const dx = event.clientX - pointerStart.x;
            const dy = event.clientY - pointerStart.y;
            if (Math.abs(dx) >= swipeThreshold && Math.abs(dx) > Math.abs(dy)) {
                moveLane(dx < 0 ? -1 : 1);
            }
            pointerStart = null;
        }, { passive: true });

        document.addEventListener('pointercancel', event => {
            if (pointerStart && event.pointerId === pointerStart.id) pointerStart = null;
        }, { passive: true });

        window.addEventListener('resize', resizeCanvas);
        render();
    }

    window.neonRider = { init };
})();

