import { Link } from "react-router-dom";
import { ShieldCheck, ArrowLeft, Mail, Phone, MapPin } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
    useSiteContact,
    useSiteLegal,
    sanitizeRichHtmlBasic,
} from "@/lib/siteData";

const PrivacyPolicy = () => {
    const contact = useSiteContact();
    const legal = useSiteLegal();
    const pageTitle = legal.privacyPolicyTitle?.trim() || "Privacy Policy";
    const lastUpdated = legal.privacyPolicyUpdated?.trim() || "December 2026";
    const customHtml = legal.privacyPolicyContent?.trim()
        ? sanitizeRichHtmlBasic(legal.privacyPolicyContent)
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
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/80 text-blue-800 text-xs font-semibold mb-3">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Legal & Data Privacy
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
                                1. Information We Collect
                            </h2>
                            <p>
                                When you submit an enquiry through our Contact page, we collect the information you voluntarily provide: your name, email address, optional phone number, enquiry topic, and message. We may also record basic aggregate, non-personally-identifiable website visit counters (such as total page hits and anonymous visitor tokens) to understand site reach.
                            </p>
                        </section>

                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                2. How We Use Your Information
                            </h2>
                            <ul className="list-disc pl-5 space-y-1.5">
                                <li>To respond to your enquiries regarding training, apprenticeship programs (NATS/NAPS/AEDP/WISTA), partnerships, startup mentoring, CSR initiatives, or careers.</li>
                                <li>To share event information when you register or request details through linked event portals.</li>
                                <li>To improve the content, reliability, and usability of our website and services.</li>
                                <li>To protect our forms and administrative services against spam, abuse, and unauthorized access.</li>
                            </ul>
                        </section>

                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                3. Third-Party Services & External Portals
                            </h2>
                            <p>
                                Our website may link to external platforms including our Events Portal, ERP Portal, Google Maps, Google Calendar, and event registration providers (such as Konfhub). Any interaction with third-party websites is governed by their respective privacy policies.
                            </p>
                        </section>

                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                4. Data Retention & Security
                            </h2>
                            <p>
                                We retain enquiry records only as long as necessary to address your request, maintain business correspondence, or fulfill legal obligations. We apply reasonable technical and administrative safeguards to protect stored information.
                            </p>
                        </section>

                        <section className="space-y-2">
                            <h2 className="text-xl font-bold text-blue-950">
                                5. Your Rights & Requests
                            </h2>
                            <p>
                                You may request access to, correction of, or deletion of personal information you have submitted to us through our contact form by reaching out directly using the details below.
                            </p>
                        </section>

                        <section className="space-y-3 pt-4 border-t border-slate-100">
                            <h2 className="text-xl font-bold text-blue-950">
                                6. Contact Us About Privacy
                            </h2>
                            <div className="grid sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-orange-500 shrink-0" />
                                    <a href={`mailto:${contact.email}`} className="text-blue-700 hover:underline truncate">
                                        {contact.email}
                                    </a>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                                    <a href={`tel:${contact.phone.replace(/[^0-9+]/g, "")}`} className="text-slate-700 hover:underline">
                                        {contact.phone}
                                    </a>
                                </div>
                                <div className="flex items-center gap-2 sm:col-span-2">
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

export default PrivacyPolicy;
