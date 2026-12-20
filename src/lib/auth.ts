import { getStoredSessions, parseUserAgent, syncToCloud, type DeviceSession } from "./siteData";

export type AdminRole = "superadmin" | "admin" | "editor";

export interface CurrentAdminUser {
    id: string;
    email: string;
    name: string;
    role: AdminRole;
    deviceId: string;
    deviceName: string;
    lastLoginAt: string | null;
}

export interface AdminUserRecord {
    id: string;
    email: string;
    name: string;
    role: AdminRole;
    passwordHash: string;
    isActive: boolean;
    lastLoginAt: string | null;
    lastDeviceName: string;
    createdBy: string;
    createdAt: string;
}

export interface AuditChange {
    field: string;
    oldValue: string;
    newValue: string;
}

export interface AuditLogRecord {
    id: string;
    actorId: string;
    actorName: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    resourceType: string;
    resourceId: string;
    resourceLabel: string;
    summary: string;
    changes: AuditChange[];
    deviceId: string;
    deviceName: string;
    ip: string;
    createdAt: string;
}

const USERS_KEY = "resonance_admin_users";
const AUDIT_KEY = "resonance_admin_audit_logs";
const INITIALIZED_KEY = "resonance_admin_initialized";
const AUTH_STORAGE_KEY = "isAdminAuthenticated";
const USER_STORAGE_KEY = "resonance_admin_user";
const PASSWORD_UPDATED_AT_KEY = "resonance_admin_password_updated_at";
const DEVICE_ID_STORAGE_KEY = "resonance_device_id";
const SESSIONS_STORAGE_KEY = "resonance_admin_sessions";

export const MIN_PASSWORD_LENGTH = 8;

export const MASTER_SETUP_KEY =
    (typeof import.meta !== "undefined" &&
        (import.meta as unknown as { env?: Record<string, string | undefined> }).env
            ?.VITE_ADMIN_MASTER_KEY) ||
    "Resonance@Admin2026!";

const SALT = "resonance_auth_salt_v2_";

export const getOrCreateDeviceId = (): string => {
    if (typeof window === "undefined") return "";
    try {
        const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY) || "";
        if (/^dev_[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
        const rand =
            typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
        const created = `dev_${rand}`;
        localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
        return created;
    } catch {
        return "";
    }
};

export const formatIST = (iso?: string | null): string => {
    if (!iso) return "—";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "—";
    return (
        new Intl.DateTimeFormat("en-IN", {
            timeZone: "Asia/Kolkata",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        }).format(dt) + " IST"
    );
};

export const hashPassword = async (password: string): Promise<string> => {
    if (typeof window !== "undefined" && window.crypto && window.crypto.subtle) {
        try {
            const data = new TextEncoder().encode(SALT + password);
            const buf = await window.crypto.subtle.digest("SHA-256", data);
            return Array.from(new Uint8Array(buf))
                .map((b) => b.toString(16).padStart(2, "0"))
                .join("");
        } catch {
            // fallback below
        }
    }
    let hash = 0;
    const str = SALT + password;
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash).toString(16);
};

export const getAdminUsers = (): AdminUserRecord[] => {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(USERS_KEY);
        return raw ? (JSON.parse(raw) as AdminUserRecord[]) : [];
    } catch {
        return [];
    }
};

const saveAdminUsers = (users: AdminUserRecord[]) => {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    syncToCloud(USERS_KEY, users);
};

export const getAuditLogs = (): AuditLogRecord[] => {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(AUDIT_KEY);
        return raw ? (JSON.parse(raw) as AuditLogRecord[]) : [];
    } catch {
        return [];
    }
};

export const recordLocalAudit = (entry: Omit<AuditLogRecord, "id" | "createdAt">) => {
    if (typeof window === "undefined") return;
    try {
        const list = getAuditLogs();
        const next: AuditLogRecord = {
            ...entry,
            id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            createdAt: new Date().toISOString(),
        };
        localStorage.setItem(AUDIT_KEY, JSON.stringify([next, ...list].slice(0, 500)));
    } catch {
        // ignore
    }
};

export const hasAnyAdminUser = (): boolean => getAdminUsers().length > 0;

export const isPasswordInitialized = (): boolean => {
    if (typeof window === "undefined") return false;
    return hasAnyAdminUser() || localStorage.getItem(INITIALIZED_KEY) === "true";
};

export const getPasswordLastChanged = (): string | null => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(PASSWORD_UPDATED_AT_KEY);
};

export const setPasswordLastChanged = (timestamp?: string) => {
    if (typeof window === "undefined") return;
    localStorage.setItem(PASSWORD_UPDATED_AT_KEY, timestamp || new Date().toISOString());
};

export const getStoredAdminUser = (): CurrentAdminUser | null => {
    if (typeof window === "undefined") return null;
    try {
        const raw = localStorage.getItem(USER_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as CurrentAdminUser) : null;
    } catch {
        return null;
    }
};

export const checkAuth = (): boolean => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(AUTH_STORAGE_KEY) === "true" && Boolean(getStoredAdminUser());
};

/**
 * Upserts device session keyed strictly by `(userId, deviceId)` — never by IP.
 */
const upsertPersistentSession = (user: AdminUserRecord) => {
    const deviceId = getOrCreateDeviceId();
    const { deviceName, browser, os } = parseUserAgent();
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();

    const existing = getStoredSessions().filter(
        (s) =>
            !(s.userId === user.id && s.deviceId === deviceId) &&
            s.id !== "current-default",
    );
    const updated: DeviceSession[] = [
        {
            id: sessionId,
            deviceId,
            userId: user.id,
            userName: user.name,
            userEmail: user.email,
            userRole: user.role,
            deviceName,
            browser,
            os,
            ip: "Browser Local Session",
            lastIp: "Browser Local Session",
            loginTime: now,
            lastActive: now,
            isCurrent: true,
        },
        ...existing.map((s) => ({ ...s, isCurrent: false })),
    ];
    localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(updated));
    localStorage.setItem("resonance_current_session_id", sessionId);
    return { deviceId, deviceName, sessionId, now };
};

export const setupInitialAdmin = async (payload: {
    masterKey: string;
    name: string;
    email: string;
    password: string;
}): Promise<{ success: boolean; message: string; user?: CurrentAdminUser }> => {
    if (payload.masterKey.trim() !== MASTER_SETUP_KEY) {
        return { success: false, message: "Invalid Master Setup Key." };
    }
    if (payload.name.trim().length < 2) {
        return { success: false, message: "Please enter a valid full name." };
    }
    const email = payload.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { success: false, message: "Please enter a valid email address." };
    }
    if (payload.password.length < MIN_PASSWORD_LENGTH) {
        return {
            success: false,
            message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
        };
    }

    const users = getAdminUsers();
    const passwordHash = await hashPassword(payload.password);
    const now = new Date().toISOString();
    let user = users.find((u) => u.email === email);
    if (user) {
        user.name = payload.name.trim();
        user.role = "superadmin";
        user.passwordHash = passwordHash;
        user.isActive = true;
        user.lastLoginAt = now;
    } else {
        user = {
            id: `usr_${Date.now()}`,
            email,
            name: payload.name.trim(),
            role: "superadmin",
            passwordHash,
            isActive: true,
            lastLoginAt: now,
            lastDeviceName: parseUserAgent().deviceName,
            createdBy: "master-key-setup",
            createdAt: now,
        };
        users.push(user);
    }
    saveAdminUsers(users);

    const sess = upsertPersistentSession(user);
    const current: CurrentAdminUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        deviceId: sess.deviceId,
        deviceName: sess.deviceName,
        lastLoginAt: now,
    };
    localStorage.setItem(INITIALIZED_KEY, "true");
    localStorage.setItem(AUTH_STORAGE_KEY, "true");
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(current));
    setPasswordLastChanged(now);

    recordLocalAudit({
        actorId: user.id,
        actorName: user.name,
        actorEmail: user.email,
        actorRole: user.role,
        action: "setup_admin",
        resourceType: "user",
        resourceId: user.id,
        resourceLabel: user.email,
        summary: `Super Admin account created for ${user.email}`,
        changes: [],
        deviceId: sess.deviceId,
        deviceName: sess.deviceName,
        ip: "Local",
    });

    return {
        success: true,
        message: "Super Admin account created! Multi-user sign-in is now active.",
        user: current,
    };
};

export const login = async (
    email: string,
    password: string,
): Promise<{ error: string | null; needsSetup?: boolean; user?: CurrentAdminUser }> => {
    const users = getAdminUsers();
    if (users.length === 0) {
        return {
            error: "No administrator account exists yet. Complete Initial Super Admin Setup first.",
            needsSetup: true,
        };
    }
    const cleanEmail = email.trim().toLowerCase();
    const target = users.find((u) => u.email === cleanEmail);
    const deviceId = getOrCreateDeviceId();
    const deviceName = parseUserAgent().deviceName;

    if (!target || !target.isActive) {
        recordLocalAudit({
            actorId: target?.id || "",
            actorName: target?.name || cleanEmail,
            actorEmail: cleanEmail,
            actorRole: target?.role || "",
            action: "login_failed",
            resourceType: "auth",
            resourceId: deviceId,
            resourceLabel: cleanEmail,
            summary: `Failed sign-in for ${cleanEmail}`,
            changes: [],
            deviceId,
            deviceName,
            ip: "Local",
        });
        return {
            error: target && !target.isActive
                ? "This account is deactivated."
                : "Invalid email or password.",
        };
    }

    const inputHash = await hashPassword(password);
    if (inputHash !== target.passwordHash) {
        recordLocalAudit({
            actorId: target.id,
            actorName: target.name,
            actorEmail: target.email,
            actorRole: target.role,
            action: "login_failed",
            resourceType: "auth",
            resourceId: deviceId,
            resourceLabel: target.email,
            summary: `Incorrect password entered for ${target.email}`,
            changes: [],
            deviceId,
            deviceName,
            ip: "Local",
        });
        return { error: "Invalid email or password." };
    }

    const sess = upsertPersistentSession(target);
    target.lastLoginAt = sess.now;
    target.lastDeviceName = sess.deviceName;
    saveAdminUsers(users);

    const current: CurrentAdminUser = {
        id: target.id,
        email: target.email,
        name: target.name,
        role: target.role,
        deviceId: sess.deviceId,
        deviceName: sess.deviceName,
        lastLoginAt: sess.now,
    };
    localStorage.setItem(AUTH_STORAGE_KEY, "true");
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(current));

    recordLocalAudit({
        actorId: target.id,
        actorName: target.name,
        actorEmail: target.email,
        actorRole: target.role,
        action: "login",
        resourceType: "auth",
        resourceId: sess.deviceId,
        resourceLabel: sess.deviceName,
        summary: `${target.name} signed in from ${sess.deviceName}`,
        changes: [],
        deviceId: sess.deviceId,
        deviceName: sess.deviceName,
        ip: "Local",
    });

    return { error: null, user: current };
};

export const resetPasswordWithMasterKey = async (
    masterKey: string,
    newPassword: string,
    email?: string,
): Promise<{ success: boolean; message: string }> => {
    if (masterKey.trim() !== MASTER_SETUP_KEY) {
        return { success: false, message: "Invalid Master Verification Key." };
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
        return {
            success: false,
            message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
        };
    }
    const users = getAdminUsers();
    const target = email?.trim()
        ? users.find((u) => u.email === email.trim().toLowerCase())
        : users.find((u) => u.role === "superadmin") || users[0];

    if (!target) {
        return {
            success: false,
            message: "No account found. Complete Initial Super Admin Setup first.",
        };
    }
    target.passwordHash = await hashPassword(newPassword);
    target.isActive = true;
    saveAdminUsers(users);
    const sess = upsertPersistentSession(target);
    const current: CurrentAdminUser = {
        id: target.id,
        email: target.email,
        name: target.name,
        role: target.role,
        deviceId: sess.deviceId,
        deviceName: sess.deviceName,
        lastLoginAt: sess.now,
    };
    localStorage.setItem(AUTH_STORAGE_KEY, "true");
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(current));
    setPasswordLastChanged(sess.now);
    return { success: true, message: `Password reset for ${target.email}.` };
};

export const changePassword = async (
    currentPassword: string,
    newPassword: string,
): Promise<{ success: boolean; message: string }> => {
    const current = getStoredAdminUser();
    if (!current) return { success: false, message: "Please sign in first." };
    const users = getAdminUsers();
    const target = users.find((u) => u.id === current.id);
    if (!target) return { success: false, message: "Account not found." };
    const check = await hashPassword(currentPassword);
    if (check !== target.passwordHash) {
        return { success: false, message: "Current password is incorrect." };
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
        return {
            success: false,
            message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
        };
    }
    target.passwordHash = await hashPassword(newPassword);
    saveAdminUsers(users);
    setPasswordLastChanged();
    recordLocalAudit({
        actorId: current.id,
        actorName: current.name,
        actorEmail: current.email,
        actorRole: current.role,
        action: "password_change",
        resourceType: "user",
        resourceId: current.id,
        resourceLabel: current.email,
        summary: `${current.name} updated their password`,
        changes: [],
        deviceId: current.deviceId,
        deviceName: current.deviceName,
        ip: "Local",
    });
    return { success: true, message: "Password updated successfully." };
};

export const createAdminUser = async (payload: {
    name: string;
    email: string;
    role: AdminRole;
    password: string;
}): Promise<{ ok: boolean; message: string }> => {
    const actor = getStoredAdminUser();
    if (!actor || actor.role === "editor") {
        return { ok: false, message: "Permission denied." };
    }
    if (actor.role === "admin" && payload.role !== "editor") {
        return { ok: false, message: "Admins can only create Editor accounts." };
    }
    const email = payload.email.trim().toLowerCase();
    const users = getAdminUsers();
    if (users.some((u) => u.email === email)) {
        return { ok: false, message: "An account with this email already exists." };
    }
    if (payload.password.length < MIN_PASSWORD_LENGTH) {
        return {
            ok: false,
            message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
        };
    }
    const newUser: AdminUserRecord = {
        id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        email,
        name: payload.name.trim(),
        role: payload.role,
        passwordHash: await hashPassword(payload.password),
        isActive: true,
        lastLoginAt: null,
        lastDeviceName: "",
        createdBy: actor.email,
        createdAt: new Date().toISOString(),
    };
    saveAdminUsers([...users, newUser]);
    recordLocalAudit({
        actorId: actor.id,
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "user_created",
        resourceType: "user",
        resourceId: newUser.id,
        resourceLabel: email,
        summary: `Created ${payload.role} account ${email}`,
        changes: [
            { field: "name", oldValue: "", newValue: newUser.name },
            { field: "role", oldValue: "", newValue: newUser.role },
        ],
        deviceId: actor.deviceId,
        deviceName: actor.deviceName,
        ip: "Local",
    });
    return { ok: true, message: `Created ${payload.role} login for ${email}.` };
};

export const updateAdminUser = async (
    id: string,
    updates: { name?: string; role?: AdminRole; isActive?: boolean; newPassword?: string },
): Promise<{ ok: boolean; message: string }> => {
    const actor = getStoredAdminUser();
    if (!actor || actor.role === "editor") return { ok: false, message: "Permission denied." };
    const users = getAdminUsers();
    const target = users.find((u) => u.id === id);
    if (!target) return { ok: false, message: "User not found." };
    if (actor.role === "admin" && target.role !== "editor") {
        return { ok: false, message: "Only Super Admins can edit this user." };
    }
    if (updates.role && actor.role === "admin" && updates.role !== "editor") {
        return { ok: false, message: "Only Super Admins can assign higher roles." };
    }
    if (
        target.role === "superadmin" &&
        ((updates.role && updates.role !== "superadmin") || updates.isActive === false)
    ) {
        const otherSupers = users.filter(
            (u) => u.id !== id && u.role === "superadmin" && u.isActive,
        );
        if (otherSupers.length === 0) {
            return { ok: false, message: "Cannot disable or demote the last Super Admin." };
        }
    }
    if (updates.name) target.name = updates.name.trim();
    if (updates.role) target.role = updates.role;
    if (typeof updates.isActive === "boolean") target.isActive = updates.isActive;
    if (updates.newPassword) {
        if (updates.newPassword.length < MIN_PASSWORD_LENGTH) {
            return { ok: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} chars.` };
        }
        target.passwordHash = await hashPassword(updates.newPassword);
    }
    saveAdminUsers(users);
    if (actor.id === target.id && updates.name) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ ...actor, name: target.name }));
    }
    recordLocalAudit({
        actorId: actor.id,
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "user_updated",
        resourceType: "user",
        resourceId: target.id,
        resourceLabel: target.email,
        summary: `Updated account ${target.email}`,
        changes: [],
        deviceId: actor.deviceId,
        deviceName: actor.deviceName,
        ip: "Local",
    });
    return { ok: true, message: "Account updated." };
};

export const deleteAdminUser = (id: string): { ok: boolean; message: string } => {
    const actor = getStoredAdminUser();
    if (!actor || actor.role === "editor") return { ok: false, message: "Permission denied." };
    if (actor.id === id) return { ok: false, message: "You cannot delete your own account." };
    const users = getAdminUsers();
    const target = users.find((u) => u.id === id);
    if (!target) return { ok: false, message: "User not found." };
    if (actor.role === "admin" && target.role !== "editor") {
        return { ok: false, message: "Only Super Admins can delete this account." };
    }
    if (target.role === "superadmin" && target.isActive) {
        const otherSupers = users.filter(
            (u) => u.id !== id && u.role === "superadmin" && u.isActive,
        );
        if (otherSupers.length === 0) {
            return { ok: false, message: "Cannot delete the last Super Admin." };
        }
    }
    saveAdminUsers(users.filter((u) => u.id !== id));
    recordLocalAudit({
        actorId: actor.id,
        actorName: actor.name,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "user_deleted",
        resourceType: "user",
        resourceId: target.id,
        resourceLabel: target.email,
        summary: `Deleted account ${target.email}`,
        changes: [],
        deviceId: actor.deviceId,
        deviceName: actor.deviceName,
        ip: "Local",
    });
    return { ok: true, message: `Deleted ${target.email}.` };
};

export const updateOwnProfileName = (name: string): { ok: boolean; message: string } => {
    const actor = getStoredAdminUser();
    if (!actor) return { ok: false, message: "Not signed in." };
    const clean = name.trim();
    if (clean.length < 2) return { ok: false, message: "Name is too short." };
    const users = getAdminUsers();
    const target = users.find((u) => u.id === actor.id);
    if (target) {
        target.name = clean;
        saveAdminUsers(users);
    }
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ ...actor, name: clean }));
    return { ok: true, message: "Profile updated." };
};

export const logout = () => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    // Keep DEVICE_ID_STORAGE_KEY so re-login reuses the same system entry
};
