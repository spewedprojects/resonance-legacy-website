import React from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Users, Award } from "lucide-react";
import { useSiteTeam, useSiteAdvisors } from "@/lib/siteData";
import ManageTeam from "./ManageTeam";
import ManageAdvisory from "./ManageAdvisory";

type PeopleTab = "team" | "advisory";

const ManageTeamAndAdvisory: React.FC = () => {
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const team = useSiteTeam();
    const advisors = useSiteAdvisors();

    const activeTeamCount = team.filter((m) => !m.isFormer).length;

    const paramTab = searchParams.get("tab");
    const activeTab: PeopleTab =
        paramTab === "advisory" || paramTab === "team"
            ? paramTab
            : location.pathname.endsWith("/advisory")
              ? "advisory"
              : "team";

    const switchTab = (tab: PeopleTab) => {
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
                    aria-label="Team and Advisory sections"
                    className="grid grid-cols-2 sm:inline-flex items-center bg-slate-100/90 p-1 rounded-xl gap-1">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "team"}
                        onClick={() => switchTab("team")}
                        className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                            activeTab === "team"
                                ? "bg-white text-blue-950 shadow-sm ring-1 ring-slate-200/80"
                                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                        }`}>
                        <Users
                            className={`w-4 h-4 ${
                                activeTab === "team" ? "text-blue-600" : "text-slate-400"
                            }`}
                        />
                        <span>Team Members</span>
                        <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                activeTab === "team"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-slate-200/80 text-slate-600"
                            }`}>
                            {activeTeamCount}
                        </span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "advisory"}
                        onClick={() => switchTab("advisory")}
                        className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                            activeTab === "advisory"
                                ? "bg-white text-blue-950 shadow-sm ring-1 ring-slate-200/80"
                                : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                        }`}>
                        <Award
                            className={`w-4 h-4 ${
                                activeTab === "advisory" ? "text-orange-500" : "text-slate-400"
                            }`}
                        />
                        <span>Advisory Board</span>
                        <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                activeTab === "advisory"
                                    ? "bg-orange-100 text-orange-800"
                                    : "bg-slate-200/80 text-slate-600"
                            }`}>
                            {advisors.length}
                        </span>
                    </button>
                </div>

                <div className="hidden md:flex items-center px-3 text-xs text-slate-500 font-medium">
                    {activeTab === "team"
                        ? "Manage active organization members, placement settings & alumni"
                        : "Manage distinguished Advisory Board members shown on the Homepage"}
                </div>
            </div>

            {/* Active Tab View */}
            <div role="tabpanel">
                {activeTab === "team" ? <ManageTeam /> : <ManageAdvisory />}
            </div>
        </div>
    );
};

export default ManageTeamAndAdvisory;
