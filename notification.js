// ==================== Notification System ====================
// Bell icon + dropdown แจ้งเตือนกิจกรรม
// ระดับการแจ้งเตือน: วันนี้, พรุ่งนี้, 30 นาทีก่อนกิจกรรม

const NOTIF_CHECK_INTERVAL = 60 * 1000; // ตรวจสอบทุก 1 นาที
const NOTIF_STORAGE_KEY = 'dismissed_notifications'; // เก็บ id ที่ dismiss แล้ว

let notifTimer = null;

// ==================== Helper ====================

function getTodayStr() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}

function getTomorrowStr() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function getCurrentTimeMinutes() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
}

function timeStrToMinutes(timeStr) {
    if (!timeStr) return null;
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
}

function getDismissed() {
    try {
        return JSON.parse(localStorage.getItem(NOTIF_STORAGE_KEY) || '[]');
    } catch { return []; }
}

function dismissNotification(key) {
    const dismissed = getDismissed();
    if (!dismissed.includes(key)) {
        dismissed.push(key);
        // เก็บไว้แค่ 100 รายการล่าสุดเพื่อไม่ให้ localStorage ใหญ่เกิน
        if (dismissed.length > 100) dismissed.splice(0, dismissed.length - 100);
        localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(dismissed));
    }
    renderNotifications();
}

// ==================== คำนวณการแจ้งเตือน ====================

async function computeNotifications() {
    const user = getCurrentUser();
    if (!user || user.role === 'guest') return [];

    let activities = [];
    try {
        activities = await getActivities();
    } catch (e) { return []; }

    const today = getTodayStr();
    const tomorrow = getTomorrowStr();
    const nowMinutes = getCurrentTimeMinutes();
    const dismissed = getDismissed();
    const notifications = [];

    activities.forEach(a => {
        const actMinutes = timeStrToMinutes(a.time);

        // --- วันเดียวกัน (กิจกรรมวันนี้) ---
        if (a.date === today) {
            const key = `today-${a.id}`;
            if (!dismissed.includes(key)) {
                const minutesLeft = actMinutes !== null ? actMinutes - nowMinutes : null;
                // แสดงตลอดวัน ถ้ากิจกรรมยังไม่ผ่านไป
                if (actMinutes === null || actMinutes >= nowMinutes) {
                    notifications.push({
                        key,
                        id: a.id,
                        level: minutesLeft !== null && minutesLeft <= 30 && minutesLeft >= 0 ? 'urgent' : 'today',
                        title: a.name,
                        date: a.date,
                        time: a.time,
                        type_name: a.type_name,
                        type_color: a.type_color,
                        minutesLeft
                    });
                }
            }
        }

        // --- 1 วันก่อน (พรุ่งนี้) ---
        if (a.date === tomorrow) {
            const key = `tomorrow-${a.id}`;
            if (!dismissed.includes(key)) {
                notifications.push({
                    key,
                    id: a.id,
                    level: 'tomorrow',
                    title: a.name,
                    date: a.date,
                    time: a.time,
                    type_name: a.type_name,
                    type_color: a.type_color,
                    minutesLeft: null
                });
            }
        }
    });

    // เรียง: urgent ก่อน → today → tomorrow แล้วตามเวลา
    const levelOrder = { urgent: 0, today: 1, tomorrow: 2 };
    notifications.sort((a, b) => {
        if (levelOrder[a.level] !== levelOrder[b.level])
            return levelOrder[a.level] - levelOrder[b.level];
        return (a.time || '').localeCompare(b.time || '');
    });

    return notifications;
}

// ==================== Render ====================

function getLevelConfig(level) {
    return {
        urgent: { icon: 'fa-bell text-danger', badge: 'bg-danger', label: '⚡ ใน 30 นาที!', bg: '#fff5f5' },
        today:  { icon: 'fa-clock text-warning', badge: 'bg-warning text-dark', label: '📅 วันนี้', bg: '#fffbeb' },
        tomorrow: { icon: 'fa-calendar text-info', badge: 'bg-info', label: '📆 พรุ่งนี้', bg: '#f0f9ff' }
    }[level];
}

async function renderNotifications() {
    const dropdown = document.getElementById('notifDropdown');
    const badge = document.getElementById('notifBadge');
    if (!dropdown || !badge) return;

    const notifications = await computeNotifications();

    // Bell shake ถ้ามี urgent
    const hasUrgent = notifications.some(n => n.level === 'urgent');
    const bellIcon = document.querySelector('#notifBtn .fa-bell');
    if (bellIcon && hasUrgent) {
        bellIcon.classList.remove('bell-shake');
        void bellIcon.offsetWidth; // reflow
        bellIcon.classList.add('bell-shake');
    }

    // อัปเดต badge
    if (notifications.length === 0) {
        badge.style.display = 'none';
    } else {
        badge.style.display = 'flex';
        badge.textContent = notifications.length > 9 ? '9+' : notifications.length;
    }

    // Render dropdown items
    if (notifications.length === 0) {
        dropdown.innerHTML = `
            <div class="notif-empty">
                <i class="fas fa-check-circle fa-2x text-success mb-2"></i>
                <p class="mb-0 text-muted">ไม่มีกิจกรรมที่ต้องแจ้งเตือน</p>
            </div>`;
        return;
    }

    let html = `<div class="notif-header">
        <span><i class="fas fa-bell me-2"></i>การแจ้งเตือน</span>
        <button class="notif-clear-all" onclick="dismissAllNotifications()">ล้างทั้งหมด</button>
    </div>`;

    notifications.forEach(n => {
        const cfg = getLevelConfig(n.level);
        const timeDisplay = n.time ? `${n.time} น.` : '';
        const minuteLabel = n.level === 'urgent' && n.minutesLeft !== null
            ? `<span class="notif-urgent-label">อีก ${n.minutesLeft} นาที</span>`
            : '';
        const typeColor = n.type_color || '#6b7280';
        const typeBadge = n.type_name
            ? `<span class="notif-type-badge" style="background:${typeColor};">${n.type_name}</span>`
            : '';

        html += `
            <div class="notif-item" style="background:${cfg.bg};" onclick="goToActivity('${n.date}')">
                <div class="notif-item-icon">
                    <i class="fas ${cfg.icon}"></i>
                </div>
                <div class="notif-item-body">
                    <div class="notif-item-title">${n.title} ${typeBadge}</div>
                    <div class="notif-item-sub">
                        <span class="badge ${cfg.badge}" style="font-size:10px;">${cfg.label}</span>
                        <span class="ms-2">${timeDisplay}</span>
                        ${minuteLabel}
                    </div>
                </div>
                <button class="notif-dismiss" onclick="event.stopPropagation(); dismissNotification('${n.key}')" title="ปิด">
                    <i class="fas fa-times"></i>
                </button>
            </div>`;
    });

    dropdown.innerHTML = html;
}

function goToActivity(dateStr) {
    // ถ้าอยู่หน้า index ให้ไปเลือกวันนั้น
    if (window.location.pathname.includes('index') || window.location.pathname === '/' || window.location.pathname.endsWith('/')) {
        closeNotifDropdown();
        // trigger click ที่ calendar day ถ้ามี หรือ redirect พร้อม param
        window.location.href = `index.html?date=${dateStr}`;
    } else {
        window.location.href = `index.html?date=${dateStr}`;
    }
}

async function dismissAllNotifications() {
    const notifications = await computeNotifications();
    const dismissed = getDismissed();
    notifications.forEach(n => {
        if (!dismissed.includes(n.key)) dismissed.push(n.key);
    });
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(dismissed));
    renderNotifications();
}

// ==================== Toggle Dropdown ====================

function toggleNotifDropdown(e) {
    e.stopPropagation();
    const panel = document.getElementById('notifPanel');
    if (!panel) return;
    const isOpen = panel.classList.contains('notif-open');
    closeNotifDropdown();
    if (!isOpen) {
        panel.classList.add('notif-open');
        renderNotifications(); // refresh เมื่อเปิด
    }
}

function closeNotifDropdown() {
    const panel = document.getElementById('notifPanel');
    if (panel) panel.classList.remove('notif-open');
}

// คลิกที่อื่นปิด dropdown
document.addEventListener('click', (e) => {
    if (!e.target.closest('#notifWrapper')) closeNotifDropdown();
});

// ==================== Init & Auto-refresh ====================

async function initNotifications() {
    const user = getCurrentUser();
    if (!user || user.role === 'guest') return;

    await renderNotifications();

    // Auto-refresh ทุก 1 นาที (ตรวจสอบ 30 นาที และอัปเดต badge)
    if (notifTimer) clearInterval(notifTimer);
    notifTimer = setInterval(renderNotifications, NOTIF_CHECK_INTERVAL);
}

// ==================== Handle ?date= param (index.html) ====================

function handleDateParam() {
    const params = new URLSearchParams(window.location.search);
    const date = params.get('date');
    if (date && typeof selectDate === 'function') {
        // รอ calendar render เสร็จแล้วค่อย select
        setTimeout(() => {
            const dayEl = document.querySelector(`.calendar-day[data-date="${date}"]`);
            if (dayEl) dayEl.click();
        }, 500);
    }
}