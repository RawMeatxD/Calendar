// การตั้งค่า API
const API_URL = 'http://localhost:3000/api';

function getToken() { return localStorage.getItem('token'); }
function getCurrentUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
}
function isLoggedIn() { return !!getToken(); }
function getUserType() { const user = getCurrentUser(); return user ? user.role : null; }

function authHeaders() {
    const token = getToken();
    return {
        'Content-Type': 'application/json',
        ...(token && { 'Authorization': `Bearer ${token}` })
    };
}

function handleUnauthorized() {
    alert('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
}

function logout() {
    if (confirm('คุณต้องการออกจากระบบหรือไม่?')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    }
}

// ==================== ฟังก์ชัน normalize date ====================
// MySQL ส่ง date มาในรูปแบบ "2026-02-25T00:00:00.000Z" หรือ "2026-02-25"
// ฟังก์ชันนี้ตัดให้เหลือแค่ "YYYY-MM-DD" เสมอ ป้องกัน timezone shift
function normalizeDate(dateVal) {
    if (!dateVal) return '';
    // ถ้าเป็น string ให้ตัดที่ 'T' หรือ ' '
    if (typeof dateVal === 'string') return dateVal.split('T')[0].split(' ')[0];
    // ถ้าเป็น Date object ให้แปลงด้วย local timezone
    if (dateVal instanceof Date) {
        const y = dateVal.getFullYear();
        const m = String(dateVal.getMonth() + 1).padStart(2, '0');
        const d = String(dateVal.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    return String(dateVal).split('T')[0];
}

// แปลง "YYYY-MM-DD" → ปี เดือน วัน โดยไม่ผ่าน Date parse (ป้องกัน UTC shift)
function parseDateParts(dateStr) {
    const s = normalizeDate(dateStr);
    const parts = s.split('-');
    return {
        year: parseInt(parts[0]),
        month: parseInt(parts[1]) - 1,  // 0-indexed
        day: parseInt(parts[2])
    };
}

// ==================== Activity Types API ====================

async function getActivityTypes() {
    try {
        const response = await fetch(`${API_URL}/activity-types`, { headers: authHeaders() });
        if (!response.ok) return [];
        const result = await response.json();
        if (result.success) return result.data;
        return [];
    } catch (error) {
        console.warn('Cannot fetch activity types');
        return [];
    }
}

async function updateActivityTypeColor(id, color) {
    try {
        const response = await fetch(`${API_URL}/activity-types/${id}`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ color })
        });
        if (response.status === 401 || response.status === 403) { handleUnauthorized(); return false; }
        const result = await response.json();
        return result.success;
    } catch (error) {
        console.error('Error updating activity type color:', error);
        return false;
    }
}

// ==================== mapActivity ====================
// normalize ทุก field ที่อาจมีปัญหา timezone
function mapActivity(a) {
    return {
        id: a.id,
        name: a.name,
        date: normalizeDate(a.date),
        time: a.time ? a.time.substring(0, 5) : '',
        end_time: a.end_time ? a.end_time.substring(0, 5) : null,
        details: a.details,
        owner: a.owner,
        type_id: a.type_id || null,
        type_name: a.type_name || null,
        type_color: a.type_color || null,
        type_priority: (a.type_priority !== null && a.type_priority !== undefined)
            ? parseInt(a.type_priority, 10) : null,
        created_by: a.created_by || null,
        created_by_name: a.created_by_name || null,
        updated_by: a.updated_by || null,
        updated_by_name: a.updated_by_name || null,
        created_at: a.created_at || null,
        updated_at: a.updated_at || null
    };
}

// ==================== Users API ====================

async function getActiveUsers() {
    try {
        const response = await fetch(`${API_URL}/users/active`, { headers: authHeaders() });
        if (!response.ok) {
            console.warn('Cannot fetch users, status:', response.status);
            return [];
        }
        const result = await response.json();
        if (result.success) return result.data;
        return [];
    } catch (error) {
        console.warn('Cannot fetch active users:', error);
        return [];
    }
}

async function searchUsers(term) {
    try {
        const response = await fetch(`${API_URL}/users/active?search=${encodeURIComponent(term)}`, { headers: authHeaders() });
        if (!response.ok) return [];
        const result = await response.json();
        if (result.success) return result.data;
        return [];
    } catch (error) {
        return [];
    }
}

// ==================== Activities API ====================

async function getActivities() {
    try {
        const response = await fetch(`${API_URL}/activities`, { headers: authHeaders() });
        if (response.status === 401 || response.status === 403) { return []; }
        const result = await response.json();
        if (result.success) return result.data.map(mapActivity);
        return getActivitiesFromLocalStorage();
    } catch (error) {
        console.warn('API unavailable, using LocalStorage fallback');
        return getActivitiesFromLocalStorage();
    }
}

async function getActivitiesByDate(dateString) {
    try {
        const response = await fetch(`${API_URL}/activities/date/${dateString}`, { headers: authHeaders() });
        if (response.status === 401 || response.status === 403) { return []; }
        const result = await response.json();
        if (result.success) return result.data.map(mapActivity);
        return [];
    } catch (error) {
        const all = getActivitiesFromLocalStorage();
        return all.filter(a => normalizeDate(a.date) === dateString);
    }
}

async function createActivity(activityData) {
    try {
        const response = await fetch(`${API_URL}/activities`, {
            method: 'POST', headers: authHeaders(), body: JSON.stringify(activityData)
        });
        if (response.status === 401 || response.status === 403) { handleUnauthorized(); return null; }
        const result = await response.json();
        if (result.success) return result.data;
        alert(result.message || 'เกิดข้อผิดพลาดในการเพิ่มกิจกรรม');
        return null;
    } catch (error) {
        console.warn('API unavailable, saving to LocalStorage');
        const activities = getActivitiesFromLocalStorage();
        const newActivity = { id: Date.now(), ...activityData };
        activities.push(newActivity);
        localStorage.setItem('activities', JSON.stringify(activities));
        return newActivity;
    }
}

async function updateActivity(id, activityData) {
    try {
        const response = await fetch(`${API_URL}/activities/${id}`, {
            method: 'PUT', headers: authHeaders(), body: JSON.stringify(activityData)
        });
        if (response.status === 401 || response.status === 403) { handleUnauthorized(); return null; }
        const result = await response.json();
        if (result.success) return result.data;
        alert(result.message || 'เกิดข้อผิดพลาดในการแก้ไขกิจกรรม');
        return null;
    } catch (error) {
        console.warn('API unavailable, updating LocalStorage');
        const activities = getActivitiesFromLocalStorage();
        const idx = activities.findIndex(a => a.id == id);
        if (idx !== -1) {
            activities[idx] = { id: parseInt(id), ...activityData };
            localStorage.setItem('activities', JSON.stringify(activities));
            return activities[idx];
        }
        return null;
    }
}

async function removeActivity(id) {
    try {
        const response = await fetch(`${API_URL}/activities/${id}`, {
            method: 'DELETE', headers: authHeaders()
        });
        if (response.status === 401 || response.status === 403) { handleUnauthorized(); return false; }
        const result = await response.json();
        if (result.success) return true;
        alert(result.message || 'เกิดข้อผิดพลาดในการลบกิจกรรม');
        return false;
    } catch (error) {
        console.warn('API unavailable, deleting from LocalStorage');
        const activities = getActivitiesFromLocalStorage().filter(a => a.id != id);
        localStorage.setItem('activities', JSON.stringify(activities));
        return true;
    }
}

// ==================== LocalStorage Fallback ====================

function getActivitiesFromLocalStorage() {
    const activities = localStorage.getItem('activities');
    return activities ? JSON.parse(activities) : [];
}

// ==================== Helper Functions ====================

// แปลง "YYYY-MM-DD" → วันที่ภาษาไทย โดยไม่ผ่าน UTC parse
function formatThaiDate(dateStr) {
    const s = normalizeDate(dateStr);
    if (!s) return '-';
    const { year, month, day } = parseDateParts(s);
    return new Date(year, month, day).toLocaleDateString('th-TH', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
}

function formatTime(timeString) { return timeString + ' น.'; }

// getActivitiesByMonth — ใช้ parseDateParts แทน new Date() ป้องกัน UTC shift
async function getActivitiesByMonth(year, month) {
    const activities = await getActivities();
    return activities.filter(a => {
        const { year: y, month: m } = parseDateParts(a.date);
        return y === year && m === month;
    });
}

async function getUpcomingActivities() {
    const activities = await getActivities();
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    return activities.filter(a => normalizeDate(a.date) >= today)
        .sort((a, b) => normalizeDate(a.date).localeCompare(normalizeDate(b.date)));
}

async function getPastActivities() {
    const activities = await getActivities();
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    return activities.filter(a => normalizeDate(a.date) < today)
        .sort((a, b) => normalizeDate(b.date).localeCompare(normalizeDate(a.date)));
}

async function searchActivities(searchTerm) {
    try {
        const response = await fetch(`${API_URL}/activities/search/${encodeURIComponent(searchTerm)}`, {
            headers: authHeaders()
        });
        const result = await response.json();
        if (result.success) return result.data.map(mapActivity);
        return [];
    } catch (error) { return []; }
}

async function checkAPIConnection() {
    try {
        const response = await fetch(`${API_URL}/health`);
        const result = await response.json();
        if (result.success) { console.log('✅ API Connected:', result.message); return true; }
        return false;
    } catch (error) {
        console.error('❌ API Connection Failed:', error);
        console.warn('⚠️ Using LocalStorage as fallback');
        return false;
    }
}

console.log('%c🗓️ ระบบจัดการปฏิทินกิจกรรม', 'font-size: 20px; color: #0ea5e9; font-weight: bold;');
console.log('API URL:', API_URL);
checkAPIConnection();