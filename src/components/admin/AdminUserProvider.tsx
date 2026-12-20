import React, { createContext, useCallback, useContext, useState } from "react";
import { getStoredAdminUser, type AdminRole, type CurrentAdminUser } from "@/lib/auth";

interface AdminUserContextValue {
    user: CurrentAdminUser | null;
    refreshUser: () => void;
    isSuperAdmin: boolean;
    isAdminOrHigher: boolean;
}

const AdminUserContext = createContext<AdminUserContextValue>({
    user: null,
    refreshUser: () => {},
    isSuperAdmin: false,
    isAdminOrHigher: false,
});

export function AdminUserProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<CurrentAdminUser | null>(() => getStoredAdminUser());

    const refreshUser = useCallback(() => {
        setUser(getStoredAdminUser());
    }, []);

    return (
        <AdminUserContext.Provider
            value={{
                user,
                refreshUser,
                isSuperAdmin: user?.role === "superadmin",
                isAdminOrHigher: user?.role === "superadmin" || user?.role === "admin",
            }}>
            {children}
        </AdminUserContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdminUser() {
    return useContext(AdminUserContext);
}

// eslint-disable-next-line react-refresh/only-export-components
export const ROLE_BADGE_STYLES: Record<AdminRole, string> = {
    superadmin: "bg-purple-100 text-purple-800 border-purple-200",
    admin: "bg-blue-100 text-blue-800 border-blue-200",
    editor: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

// eslint-disable-next-line react-refresh/only-export-components
export const ROLE_DISPLAY_NAMES: Record<AdminRole, string> = {
    superadmin: "Super Admin",
    admin: "Admin",
    editor: "Editor",
};
