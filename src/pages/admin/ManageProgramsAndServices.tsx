import React from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { BookOpen, Layers } from "lucide-react";
import { useSitePrograms, useSiteServices } from "@/lib/siteData";
import ManagePrograms from "./ManagePrograms";
import ManageServices from "./ManageServices";

type OfferingsTab = "programs" | "services";

const ManageProgramsAndServices: React.FC = () => {
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const programs = useSitePrograms();
    const services = useSiteServices();

    const paramTab = searchParams.get("tab");
    const activeTab: OfferingsTab =
        paramTab === "services" || paramTab === "programs"
            ? paramTab
            : location.pathname.endsWith("/services")
              ? "services"
              : "programs";

    const switchTab = (tab: OfferingsTab) => {
        const next = new URLSearchParams(searchParams);
        next.set("tab", tab);
        setSearchParams(next, { replace: true });
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Top Tab Switcher Bar */}
            <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <div
                    role="tablist"
                    aria-label="Programs and Services sections"
                    className="grid grid-cols-2 sm:inline-flex items-center bg-slate-100/90 p-1 rounded-xl gap-1">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "programs"}
                        onClick={() => switchTab("programs")}
                        className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                            activeTab === "programs"
                                ? "bg-white text-blue-950 shadow-sm ring-1 ring-slate-200/80"
                                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                        }`}>
                        <BookOpen
                            className={`w-4 h-4 ${
                                activeTab === "programs" ? "text-blue-600" : "text-slate-400"
                            }`}
                        />
                        <span>Core Programs</span>
                        <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                activeTab === "programs"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-slate-200/80 text-slate-600"
                            }`}>
                            {programs.length}
                        </span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "services"}
                        onClick={() => switchTab("services")}
                        className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                            activeTab === "services"
                                ? "bg-white text-blue-950 shadow-sm ring-1 ring-slate-200/80"
                                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                        }`}>
                        <Layers
                            className={`w-4 h-4 ${
                                activeTab === "services" ? "text-indigo-600" : "text-slate-400"
                            }`}
                        />
                        <span>Key Services</span>
                        <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                activeTab === "services"
                                    ? "bg-indigo-100 text-indigo-800"
                                    : "bg-slate-200/80 text-slate-600"
                            }`}>
                            {services.length}
                        </span>
                    </button>
                </div>

                <div className="hidden md:flex items-center px-3 text-xs text-slate-500 font-medium">
                    {activeTab === "programs"
                        ? "Showing interactive Core Programs displayed on the Homepage"
                        : "Showing Key Services & scope details displayed on the Homepage"}
                </div>
            </div>

            {/* Active Tab View */}
            <div role="tabpanel">
                {activeTab === "programs" ? <ManagePrograms /> : <ManageServices />}
            </div>
        </div>
    );
};

export default ManageProgramsAndServices;
