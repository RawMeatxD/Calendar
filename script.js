// การตั้งค่า API
// API_URL: localhost ใช้ port 3000, production ใช้ origin เดียวกับ frontend
const API_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? `http://${window.location.hostname}:3000/api`
    : `${window.location.origin}/api`;

// ฟังก์ชันจัดการ Auth
function getToken() {
    return localStorage.getItem('token');
}

function getCurrentUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
}

function isLoggedIn() {
    return !!getToken();
}

function getUserType() {
    const user = getCurrentUser();
    return user ? user.role : null;
}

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

// ==================== Activities API ====================

async function getActivities() {
    try {
        const response = await fetch(`${API_URL}/activities`, {
            headers: authHeaders()
        });

        if (response.status === 401 || response.status === 403) {
            handleUnauthorized();
            return [];
        }

        const result = await response.json();
        if (result.success) {
            return result.data.map(a => ({
                id: a.id,
                name: a.name,
                date: a.date,
                time: a.time.substring(0, 5),
                details: a.details,
                owner: a.owner
            }));
        }
        return getActivitiesFromLocalStorage();
    } catch (error) {
        console.warn('API unavailable, using LocalStorage fallback');
        return getActivitiesFromLocalStorage();
    }
}

async function getActivitiesByDate(dateString) {
    try {
        const response = await fetch(`${API_URL}/activities/date/${dateString}`, {
            headers: authHeaders()
        });
        if (response.status === 401 || response.status === 403) {
            handleUnauthorized();
            return [];
        }
        const result = await response.json();
        if (result.success) {
            return result.data.map(a => ({
                id: a.id,
                name: a.name,
                date: a.date,
                time: a.time.substring(0, 5),
                details: a.details,
                owner: a.owner
            }));
        }
        return [];
    } catch (error) {
        const all = getActivitiesFromLocalStorage();
        return all.filter(a => a.date === dateString);
    }
}

async function createActivity(activityData) {
    try {
        const response = await fetch(`${API_URL}/activities`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify(activityData)
        });
        if (response.status === 401 || response.status === 403) {
            handleUnauthorized();
            return null;
        }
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
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify(activityData)
        });
        if (response.status === 401 || response.status === 403) {
            handleUnauthorized();
            return null;
        }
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
            method: 'DELETE',
            headers: authHeaders()
        });
        if (response.status === 401 || response.status === 403) {
            handleUnauthorized();
            return false;
        }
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
    if (activities) {
        return JSON.parse(activities);
    }
    return [
        {
            id: 1,
            name: 'ประชุมทีมพัฒนา',
            date: '2026-01-15',
            time: '14:00',
            details: 'ประชุมวางแผนโปรเจกต์ใหม่ ร่วมกับทีม IT',
            owner: 'สมชาย ใจดี'
        },
        {
            id: 2,
            name: 'อบรมพนักงานใหม่',
            date: '2026-01-20',
            time: '09:00',
            details: 'ปฐมนิเทศพนักงานใหม่ประจำเดือนมกราคม',
            owner: 'สมหญิง รักงาน'
        }
    ];
}

// ==================== Helper Functions ====================

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('th-TH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

function formatTime(timeString) {
    return timeString + ' น.';
}

function isPastActivity(dateString) {
    const activityDate = new Date(dateString);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    activityDate.setHours(0, 0, 0, 0);
    return activityDate < today;
}

async function getUpcomingActivities() {
    const activities = await getActivities();
    const today = new Date().toISOString().split('T')[0];
    return activities
        .filter(a => a.date >= today)
        .sort((a, b) => new Date(a.date) - new Date(b.date));
}

async function getPastActivities() {
    const activities = await getActivities();
    const today = new Date().toISOString().split('T')[0];
    return activities
        .filter(a => a.date < today)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
}

async function getActivitiesByMonth(year, month) {
    const activities = await getActivities();
    return activities.filter(a => {
        const activityDate = new Date(a.date);
        return activityDate.getFullYear() === year && activityDate.getMonth() === month;
    });
}

async function searchActivities(searchTerm) {
    try {
        const response = await fetch(`${API_URL}/activities/search/${encodeURIComponent(searchTerm)}`, {
            headers: authHeaders()
        });
        const result = await response.json();
        if (result.success) {
            return result.data.map(a => ({
                id: a.id,
                name: a.name,
                date: a.date,
                time: a.time.substring(0, 5),
                details: a.details,
                owner: a.owner
            }));
        }
        return [];
    } catch (error) {
        return [];
    }
}

function clearAllData() {
    if (confirm('คุณต้องการลบข้อมูลทั้งหมดหรือไม่? การกระทำนี้จะลบข้อมูลใน LocalStorage เท่านั้น ข้อมูลใน Database จะยังอยู่')) {
        localStorage.clear();
        alert('ลบข้อมูล LocalStorage เรียบร้อย กรุณารีโหลดหน้าเว็บ');
        location.reload();
    }
}

async function checkAPIConnection() {
    try {
        const response = await fetch(`${API_URL}/health`);
        const result = await response.json();
        if (result.success) {
            console.log('✅ API Connected:', result.message);
            return true;
        }
        return false;
    } catch (error) {
        console.error('❌ API Connection Failed:', error);
        console.warn('⚠️ Using LocalStorage as fallback');
        return false;
    }
}

// ==================== Console Info ====================

console.log('%c🗓️ ระบบจัดการปฏิทินกิจกรรม', 'font-size: 20px; color: #0ea5e9; font-weight: bold;');
console.log('ฟังก์ชันที่มีให้ใช้:');
console.log('- getCurrentUser() - ดูข้อมูลผู้ใช้ปัจจุบัน');
console.log('- getActivities() - ดูกิจกรรมทั้งหมด (async)');
console.log('- checkAPIConnection() - ตรวจสอบการเชื่อมต่อ API (async)');
console.log('- logout() - ออกจากระบบ');

checkAPIConnection();
