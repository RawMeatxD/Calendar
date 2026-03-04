// script.js — Activity Calendar (complete version)

// ==================== Config ====================
const API_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? `http://${window.location.hostname}:3000/api`
    : `${window.location.origin}/api`;

// ==================== Auth Helpers ====================

function getToken() {
    return localStorage.getItem('token');
}

function getCurrentUser() {
    try {
        const u = localStorage.getItem('user');
        return u ? JSON.parse(u) : null;
    } catch { return null; }
}

function isLoggedIn() {
    return !!getToken();
}

function authHeaders() {
    const token = getToken();
    return token ? { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

function handleUnauthorized() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
}

// ==================== Date Helpers ====================

function normalizeDate(dateVal) {
    if (!dateVal) return '';
    if (typeof dateVal === 'string') return dateVal.split('T')[0].split(' ')[0];
    if (dateVal instanceof Date) {
        const y = dateVal.getFullYear();
        const m = String(dateVal.getMonth() + 1).padStart(2, '0');
        const d = String(dateVal.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    return String(dateVal).split('T')[0];
}

function parseDateParts(dateStr) {
    const s = normalizeDate(dateStr);
    const parts = s.split('-');
    return {
        year:  parseInt(parts[0]),
        month: parseInt(parts[1]) - 1,
        day:   parseInt(parts[2])
    };
}

function formatThaiDate(dateStr) {
    if (!dateStr) return '-';
    const { year, month, day } = parseDateParts(dateStr);
    return new Date(year, month, day).toLocaleDateString('th-TH', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
}

function formatDate(dateString) {
    if (!dateString) return '-';
    return formatThaiDate(dateString);
}

function formatTime(timeString) {
    if (!timeString) return '-';
    return timeString.substring(0, 5) + ' น.';
}

function isPastActivity(dateString) {
    const today = normalizeDate(new Date());
    return normalizeDate(dateString) < today;
}

// ==================== Map Activity ====================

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
        return [];
    } catch (error) {
        console.error('Error fetching activities:', error);
        return [];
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
        console.error('Error fetching activities by date:', error);
        return [];
    }
}

async function getActivitiesByMonth(year, month) {
    const activities = await getActivities();
    return activities.filter(a => {
        const { year: y, month: m } = parseDateParts(a.date);
        return y === year && m === month;
    });
}

async function createActivity(activityData) {
    try {
        const response = await fetch(`${API_URL}/activities`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify(activityData)
        });
        if (response.status === 401) { handleUnauthorized(); return null; }
        return await response.json();
    } catch (error) {
        console.error('Error creating activity:', error);
        return null;
    }
}

async function updateActivity(id, activityData) {
    try {
        const response = await fetch(`${API_URL}/activities/${id}`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify(activityData)
        });
        if (response.status === 401) { handleUnauthorized(); return null; }
        return await response.json();
    } catch (error) {
        console.error('Error updating activity:', error);
        return null;
    }
}

async function removeActivity(id) {
    try {
        const response = await fetch(`${API_URL}/activities/${id}`, {
            method: 'DELETE',
            headers: authHeaders()
        });
        if (response.status === 401) { handleUnauthorized(); return null; }
        return await response.json();
    } catch (error) {
        console.error('Error removing activity:', error);
        return null;
    }
}

async function searchActivities(searchTerm) {
    try {
        const response = await fetch(`${API_URL}/activities/search/${encodeURIComponent(searchTerm)}`, {
            headers: authHeaders()
        });
        if (response.status === 401 || response.status === 403) return [];
        const result = await response.json();
        if (result.success) return result.data.map(mapActivity);
        return [];
    } catch (error) {
        console.error('Error searching activities:', error);
        return [];
    }
}

async function getUpcomingActivities() {
    const activities = await getActivities();
    const today = normalizeDate(new Date());
    return activities.filter(a => normalizeDate(a.date) >= today);
}

async function getPastActivities() {
    const activities = await getActivities();
    const today = normalizeDate(new Date());
    return activities.filter(a => normalizeDate(a.date) < today);
}

async function checkAPIConnection() {
    try {
        const response = await fetch(`${API_URL}/health`);
        return response.ok;
    } catch {
        return false;
    }
}
