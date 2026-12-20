import {
    Users,
    Building,
    Lightbulb,
    Trophy,
    Heart,
    Globe,
    GraduationCap,
    TrendingUp,
    FileText,
    Award,
    Eye,
} from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import TeamSection from "@/components/TeamSection";
import {
    DEFAULT_ABOUT_CORE_VALUES,
    DEFAULT_ABOUT_IMPACT_STATS,
    PAGE_COPY_FALLBACKS,
    useSitePageCopy,
    useSiteSettings,
    type PageCopyIconName,
} from "@/lib/siteData";

const VALUE_ICONS: Record<PageCopyIconName, typeof Lightbulb> = {
    GraduationCap,
    Users,
    Building,
    Lightbulb,
    TrendingUp,
    FileText,
    Award,
    Trophy,
    Heart,
    Globe,
    Eye,
};

const About = () => {
    const settings = useSiteSettings();
    const pageCopy = useSitePageCopy();

    const heroTitle = pageCopy.aboutHeroTitle?.trim() || PAGE_COPY_FALLBACKS.aboutHeroTitle;
    const heroSubtitle =
        pageCopy.aboutHeroSubtitle?.trim() || PAGE_COPY_FALLBACKS.aboutHeroSubtitle;
    const missionHeading =
        pageCopy.aboutMissionHeading?.trim() || PAGE_COPY_FALLBACKS.aboutMissionHeading;
    const missionText = pageCopy.aboutMission?.trim() || PAGE_COPY_FALLBACKS.aboutMission;
    const visionHeading =
        pageCopy.aboutVisionHeading?.trim() || PAGE_COPY_FALLBACKS.aboutVisionHeading;
    const visionText = pageCopy.aboutVision?.trim() || PAGE_COPY_FALLBACKS.aboutVision;
    const visionImage =
        pageCopy.aboutVisionImage?.trim() || PAGE_COPY_FALLBACKS.aboutVisionImage;
    const visionImageAlt =
        pageCopy.aboutVisionImageAlt?.trim() || PAGE_COPY_FALLBACKS.aboutVisionImageAlt;

    const valuesHeading =
        pageCopy.aboutValuesHeading?.trim() || PAGE_COPY_FALLBACKS.aboutValuesHeading;
    const valuesSubtitle =
        pageCopy.aboutValuesSubtitle?.trim() || PAGE_COPY_FALLBACKS.aboutValuesSubtitle;
    const coreValues =
        Array.isArray(pageCopy.aboutValues) && pageCopy.aboutValues.length > 0
            ? pageCopy.aboutValues
            : DEFAULT_ABOUT_CORE_VALUES;

    const impactHeading =
        pageCopy.aboutImpactHeading?.trim() || PAGE_COPY_FALLBACKS.aboutImpactHeading;
    const impactSubtitle =
        pageCopy.aboutImpactSubtitle?.trim() || PAGE_COPY_FALLBACKS.aboutImpactSubtitle;
    const impactStats =
        Array.isArray(pageCopy.aboutImpactStats) && pageCopy.aboutImpactStats.length > 0
            ? pageCopy.aboutImpactStats
            : DEFAULT_ABOUT_IMPACT_STATS;

    const teamTitle = pageCopy.aboutTeamTitle?.trim() || PAGE_COPY_FALLBACKS.aboutTeamTitle;
    const teamHighlight =
        pageCopy.aboutTeamHighlight?.trim() || PAGE_COPY_FALLBACKS.aboutTeamHighlight;
    const teamSubtitle =
        pageCopy.aboutTeamSubtitle?.trim() || PAGE_COPY_FALLBACKS.aboutTeamSubtitle;

    const ctaHeading = pageCopy.aboutCtaHeading?.trim() || PAGE_COPY_FALLBACKS.aboutCtaHeading;
    const ctaText = pageCopy.aboutCtaText?.trim() || PAGE_COPY_FALLBACKS.aboutCtaText;
    const ctaButtonLabel =
        pageCopy.aboutCtaButtonLabel?.trim() || PAGE_COPY_FALLBACKS.aboutCtaButtonLabel;
    const ctaButtonUrl =
        pageCopy.aboutCtaButtonUrl?.trim() || PAGE_COPY_FALLBACKS.aboutCtaButtonUrl;
    const isExternalCta = /^https?:\/\//i.test(ctaButtonUrl);

    return (
        <div className="min-h-screen bg-gradient-to-br from-white via-gray-50 to-gray-100">
            <Navbar />

            {/* Header */}
            <section className="pt-32 pb-12 text-center">
                <div className="max-w-4xl mx-auto px-6">
                    <h1 className="text-4xl md:text-5xl font-bold text-[#2E5C9D] mb-2">
                        {heroTitle}
                    </h1>
                    <p className="text-lg text-gray-700">{heroSubtitle}</p>
                </div>
            </section>

            {/* Mission / Vision */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-16 py-16 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
                <div className="space-y-6">
                    <h2 className="text-3xl font-bold text-[#2E5C9D]">{missionHeading}</h2>
                    <p className="text-base sm:text-lg font-medium text-gray-800 leading-relaxed">
                        {missionText}
                    </p>

                    <h2 className="text-3xl font-bold text-[#2E5C9D]">{visionHeading}</h2>
                    <p className="text-base sm:text-lg font-medium text-gray-800 leading-relaxed">
                        {visionText}
                    </p>
                </div>

                <div className="flex justify-center">
                    <div className="relative w-full max-w-md">
                        <div className="rounded-xl overflow-hidden shadow-xl">
                            <img
                                src={visionImage}
                                alt={visionImageAlt}
                                className="w-full object-cover"
                                loading="lazy"
                                onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src =
                                        "/media/placeholder.png";
                                }}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Core Values */}
            <section className="py-16 bg-white">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-16">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl font-bold text-[#2E5C9D]">{valuesHeading}</h2>
                        <p className="text-gray-600 mt-2">{valuesSubtitle}</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
                        {coreValues.map((v, idx) => {
                            const IconComp = VALUE_ICONS[v.icon] || Lightbulb;
                            return (
                                <div
                                    key={v.id || idx}
                                    className="bg-gradient-to-br from-gray-50 to-white border border-border rounded-2xl p-6 shadow hover:shadow-lg transition">
                                    <div className="flex items-center mb-4">
                                        <div className="w-12 h-12 flex items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl mr-3 shrink-0">
                                            <IconComp className="w-6 h-6 text-white" />
                                        </div>
                                        <h3 className="text-xl font-semibold text-[#1f3d7a]">
                                            {v.title}
                                        </h3>
                                    </div>
                                    <p className="text-sm text-gray-700">{v.desc}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Impact Stats */}
            <section className="py-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-16">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl font-bold text-[#2E5C9D]">{impactHeading}</h2>
                        <p className="text-gray-600 mt-2">{impactSubtitle}</p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-center">
                        {impactStats.map((s, i) => (
                            <div key={s.id || i} className="bg-white rounded-2xl p-6 shadow-lg">
                                <div className="text-3xl font-extrabold text-[#2E5C9D] mb-2">
                                    {s.value}
                                </div>
                                <div className="text-sm font-medium text-gray-700">{s.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Dynamic Team Section */}
            {settings.showTeamOnAbout && (
                <TeamSection
                    title={teamTitle}
                    highlightWord={teamHighlight}
                    subtitle={teamSubtitle}
                />
            )}

            {/* Call to Action */}
            <section className="py-16">
                <div className="max-w-4xl mx-auto px-6 text-center">
                    <h2 className="text-3xl font-bold text-[#2E5C9D] mb-4">{ctaHeading}</h2>
                    <p className="text-lg text-gray-700 mb-6">{ctaText}</p>
                    <div className="inline-flex gap-4 flex-wrap justify-center">
                        {isExternalCta ? (
                            <a
                                href={ctaButtonUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center px-8 py-4 rounded-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300">
                                {ctaButtonLabel}
                            </a>
                        ) : (
                            <Link
                                to={ctaButtonUrl}
                                className="inline-flex items-center justify-center px-8 py-4 rounded-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300">
                                {ctaButtonLabel}
                            </Link>
                        )}
                    </div>
                </div>
            </section>

            {/* Footer */}
            <Footer />
        </div>
    );
};

export default About;
