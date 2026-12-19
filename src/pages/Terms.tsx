import { Link } from "react-router-dom";
import { FileText, ArrowLeft, Mail, MapPin } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
    useSiteContact,
    useSiteLegal,
    sanitizeRichHtmlBasic,
} from "@/lib/siteData";

const Terms = () => {
    const contact = useSiteContact();
    const legal = useSiteLegal();
    const pageTitle = legal.termsTitle?.trim() || "Terms of Use";
    const lastUpdated = legal.termsUpdated?.trim() || "December 2026";
    const customHtml = legal.termsContent?.trim()
        ? sanitizeRichHtmlBasic(legal.termsContent)
        : "";

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/40 flex flex-col">
            <Navbar />

            <main className="flex-1 pt-28 md:pt-32 pb-20 px-4 sm:px-6">
                <div className="max-w-4xl mx-auto space-y-8">
                    <div>
                        <Link
                            to="/"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 mb-5">
                            <ArrowLeft className="w-3.5 h-3.5" />
                            Back to Home
                        </Link>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100/80 text-orange-800 text-xs font-semibold mb-3">
                            <FileText className="w-3.5 h-3.5" />
                            Website Terms
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-bold text-blue-950 tracking-tight">
                            {pageTitle}
                        </h1>
                        <p className="text-sm text-slate-500 mt-2">
                            Last updated: {lastUpdated} &middot; {contact.companyName}
                        </p>
                    </div>

                    <article className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 sm:p-10 space-y-7 text-slate-700 leading-relaxed text-sm sm:text-base">
                        {customHtml ? (
                            <div
                                className="blog-content max-w-none"
                                dangerouslySetInnerHTML={{ __html: customHtml }}
                            />
                        ) : (
                        <>
                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                1. Acceptance of Terms
                            </h2>
                            <p>
                                By accessing and using this website operated by {contact.companyName}, you agree to abide by these Terms of Use and all applicable laws and regulations in India.
                            </p>
                        </section>

                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                2. Program & Event Information
                            </h2>
                            <p>
                                Information regarding apprenticeship programs (such as NATS, NAPS, AEDP, WISTA), skill development initiatives, advisory services, events, schedules, and speakers is provided for general informational purposes and may be updated without prior notice. Formal engagements are governed by written agreements entered into separately.
                            </p>
                        </section>

                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                3. Intellectual Property
                            </h2>
                            <p>
                                Unless otherwise noted, all logos, original articles, graphics, photographs, and program descriptions displayed on this website are the property of {contact.companyName} or their respective partner organizations and are used with permission.
                            </p>
                        </section>

                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                4. Acceptable Use
                            </h2>
                            <p>
                                You agree not to misuse our contact forms, attempt unauthorized access to administrative routes or APIs, introduce malicious code, or disrupt website operations.
                            </p>
                        </section>

                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                5. External Links & Liability
                            </h2>
                            <p>
                                This site contains links to partner websites, event registration platforms, and external portals for convenience. {contact.companyName} is not responsible for the content, availability, or privacy practices of third-party websites.
                            </p>
                        </section>

                        <section className="space-y-3 pt-4 border-t border-slate-100">
                            <h2 className="text-xl font-bold text-blue-950">
                                6. Governing Law & Contact
                            </h2>
                            <p>
                                These terms are governed by the laws of India, with jurisdiction in Pune, Maharashtra. For questions regarding these Terms of Use, please contact us:
                            </p>
                            <div className="grid sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-orange-500 shrink-0" />
                                    <a href={`mailto:${contact.email}`} className="text-blue-700 hover:underline truncate">
                                        {contact.email}
                                    </a>
                                </div>
                                <div className="flex items-center gap-2">
                                    <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                                    <span>{contact.address}</span>
                                </div>
                            </div>
                        </section>
                        </>
                        )}
                    </article>
                </div>
            </main>

            <Footer />
        </div>
    );
};

export default Terms;
