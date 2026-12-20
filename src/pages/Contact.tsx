import { Mail, MapPin, Phone, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "../components/ui/button";
import {
    useSiteContact,
    addEnquiry,
    CONTACT_TOPICS,
    resolveContactTopic,
} from "@/lib/siteData";
import { toast } from "sonner";
import { CheckCircle2, AlertCircle } from "lucide-react";

const Contact = () => {
    const contact = useSiteContact();
    const [searchParams] = useSearchParams();
    const topicParam = searchParams.get("topic");
    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        topic: resolveContactTopic(topicParam),
        message: "",
        _honeypot: "",
    });
    const [submitting, setSubmitting] = useState(false);
    const [status, setStatus] = useState<null | "success" | "error">(null);
    const [errorMessage, setErrorMessage] = useState("");
    const [challenge, setChallenge] = useState<{ prompt: string; answer: number; loadedAt: number } | null>(null);
    const [challengeAnswer, setChallengeAnswer] = useState("");

    const loadChallenge = useCallback(() => {
        const useSub = Math.random() < 0.35;
        let a = Math.floor(Math.random() * 9) + 2;
        let b = Math.floor(Math.random() * 8) + 1;
        let op = "+";
        let answer = a + b;
        if (useSub) {
            if (b >= a) {
                const tmp = a;
                a = b + 1;
                b = tmp;
            }
            op = "-";
            answer = a - b;
        }
        setChallenge({ prompt: `${a} ${op} ${b} = ?`, answer, loadedAt: Date.now() });
        setChallengeAnswer("");
    }, []);

    useEffect(() => {
        loadChallenge();
    }, [loadChallenge]);

    useEffect(() => {
        if (topicParam) {
            setForm((f) => ({ ...f, topic: resolveContactTopic(topicParam) }));
        }
    }, [topicParam]);

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
    ) => {
        setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    };

    const validate = () => {
        if (!form.name.trim() || !form.email.trim() || !form.message.trim())
            return false;
        if (!/\S+@\S+\.\S+/.test(form.email)) return false;
        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validate()) {
            setErrorMessage("Please provide a valid name, email address, and message before sending.");
            setStatus("error");
            return;
        }

        if (form._honeypot) {
            setStatus("success");
            return;
        }

        if (!challenge || Date.now() - challenge.loadedAt < 1200) {
            setErrorMessage("Please wait a moment and try submitting again.");
            setStatus("error");
            return;
        }

        if (Number(challengeAnswer.trim()) !== challenge.answer || challengeAnswer.trim() === "") {
            setErrorMessage("Please solve the quick security check correctly before sending.");
            setStatus("error");
            loadChallenge();
            return;
        }

        setSubmitting(true);
        setStatus(null);
        setErrorMessage("");

        try {
            // Save to site data store (localStorage) so enquiry immediately appears in admin
            addEnquiry(form);

            // Attempt backend sync in case Netlify function is deployed
            try {
                await fetch("/.netlify/functions/submit-enquiry", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(form),
                });
            } catch (netErr) {
                // Silently continue locally
            }

            setStatus("success");
            setForm({
                name: "",
                email: "",
                phone: "",
                topic: resolveContactTopic(topicParam),
                message: "",
                _honeypot: "",
            });
            loadChallenge();
            toast.success("Thank you! Your enquiry has been received. Our team will contact you shortly.");
        } catch (err) {
            console.error("Error submitting form:", err);
            setStatus("error");
            toast.error("Failed to submit enquiry. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen relative overflow-hidden">
            <Navbar />

            {/* Decorative background like index */}
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-24 left-10 w-32 h-32 bg-gradient-to-br from-orange-400 to-orange-600 rounded-full opacity-10 blur-3xl" />
                <div className="absolute bottom-32 right-14 w-24 h-24 bg-gradient-to-br from-red-400 to-red-600 rounded-full opacity-15" />
                <div className="absolute top-1/3 right-1/4 w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full opacity-10" />
            </div>

            {/* Hero */}
            <section className="pt-32 pb-8 text-center relative z-10">
                <div className="max-w-3xl mx-auto px-6">
                    <h1 className="text-4xl md:text-5xl font-bold text-[#2E5C9D] mb-2">
                        Let's Connect
                    </h1>
                    <p className="text-lg text-gray-700">
                        Whether you’re looking to partner, enquire, or
                        collaborate — drop us a message and we’ll get back to
                        you.
                    </p>
                </div>
            </section>

            {/* Content */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-16 py-12 grid grid-cols-1 lg:grid-cols-2 gap-12 relative z-10">
                {/* Info Panel */}
                <div className="flex flex-col justify-center space-y-8">
                    <div className="bg-white rounded-2xl shadow-xl p-8 flex flex-col gap-6">
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl">
                                <Phone className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold text-[#2E5C9D]">
                                    Call Us
                                </h3>
                                <p className="text-gray-700">{contact.phone}</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-gradient-to-br from-green-500 to-green-600 rounded-xl">
                                <Mail className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold text-[#2E5C9D]">
                                    Email
                                </h3>
                                <p className="text-gray-700">
                                    {contact.email}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-gradient-to-br from-orange-500 to-red-600 rounded-xl">
                                <Mail className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold text-[#2E5C9D]">
                                    Support
                                </h3>
                                <p className="text-gray-700">
                                    {contact.supportEmail}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="text-sm text-gray-600">
                        <p className="mb-1">
                            <strong>Office Hours:</strong> {contact.officeHours}
                        </p>
                        <p>{contact.responseSlogan}</p>
                    </div>
                </div>

                {/* Form */}
                <div>
                    <div className="bg-gradient-to-br from-white to-gray-50 rounded-2xl shadow-2xl p-10">
                        <h2 className="text-2xl font-bold text-[#2E5C9D] mb-4">
                            Send a Message
                        </h2>

                        {status === "success" && (
                            <div className="mb-6 p-4 rounded-xl bg-green-50 border border-green-200 text-green-800 flex items-start gap-3 shadow-sm animate-in fade-in">
                                <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                                <div>
                                    <h4 className="font-bold text-sm text-green-900">Enquiry Sent Successfully!</h4>
                                    <p className="text-xs text-green-700 mt-0.5 leading-relaxed">
                                        Thank you for reaching out to Resonance Solutions. Our team will review your message and connect with you shortly.
                                    </p>
                                </div>
                            </div>
                        )}
                        {status === "error" && (
                            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-3 shadow-sm animate-in fade-in">
                                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                                <div>
                                    <h4 className="font-bold text-sm text-red-900">Please Check Your Submission</h4>
                                    <p className="text-xs text-red-700 mt-0.5 leading-relaxed">
                                        {errorMessage || "Please provide a valid name, email address, and message before sending."}
                                    </p>
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-6">
                            {/* Hidden honeypot for spam bots */}
                            <input
                                type="text"
                                name="_honeypot"
                                value={form._honeypot}
                                onChange={handleChange}
                                tabIndex={-1}
                                autoComplete="off"
                                aria-hidden="true"
                                className="hidden"
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <div>
                                    <label
                                        htmlFor="name"
                                        className="block text-sm font-medium text-gray-700 mb-1">
                                        Name *
                                    </label>
                                    <input
                                        id="name"
                                        name="name"
                                        value={form.name}
                                        onChange={handleChange}
                                        placeholder="Your full name"
                                        required
                                        className="w-full rounded-xl border border-border px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="email"
                                        className="block text-sm font-medium text-gray-700 mb-1">
                                        Email *
                                    </label>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        value={form.email}
                                        onChange={handleChange}
                                        placeholder="you@example.com"
                                        required
                                        className="w-full rounded-xl border border-border px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <div>
                                    <label
                                        htmlFor="phone"
                                        className="block text-sm font-medium text-gray-700 mb-1">
                                        Phone
                                    </label>
                                    <input
                                        id="phone"
                                        name="phone"
                                        type="tel"
                                        value={form.phone}
                                        onChange={handleChange}
                                        placeholder="+91 63668 24350"
                                        className="w-full rounded-xl border border-border px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="topic"
                                        className="block text-sm font-medium text-gray-700 mb-1">
                                        Enquiry Topic
                                    </label>
                                    <select
                                        id="topic"
                                        name="topic"
                                        value={form.topic}
                                        onChange={handleChange}
                                        className="w-full rounded-xl border border-border bg-white px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500">
                                        {CONTACT_TOPICS.map((topic) => (
                                            <option key={topic} value={topic}>
                                                {topic}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="message"
                                    className="block text-sm font-medium text-gray-700 mb-1">
                                    Message *
                                </label>
                                <textarea
                                    id="message"
                                    name="message"
                                    value={form.message}
                                    onChange={handleChange}
                                    placeholder="How can we help you?"
                                    required
                                    rows={5}
                                    className="w-full rounded-xl border border-border px-4 py-3 resize-none focus:outline-none focus:ring-2 focus:ring-orange-500"
                                />
                            </div>

                            {/* First-Party Anti-Spam Verification */}
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <label
                                        htmlFor="challengeAnswer"
                                        className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                                        <ShieldCheck className="w-4 h-4 text-blue-600" />
                                        Security Check *
                                    </label>
                                    <button
                                        type="button"
                                        onClick={loadChallenge}
                                        className="text-[11px] font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
                                        <RefreshCw className="w-3 h-3" />
                                        New question
                                    </button>
                                </div>
                                <div className="flex flex-wrap items-center gap-3">
                                    {challenge ? (
                                        <svg
                                            width="124"
                                            height="40"
                                            viewBox="0 0 124 40"
                                            role="img"
                                            aria-label={`Security question: ${challenge.prompt}`}
                                            className="rounded-lg border border-slate-300 bg-white shrink-0 select-none">
                                            <line x1="6" y1="30" x2="118" y2="10" stroke="#e2e8f0" strokeWidth="1.5" />
                                            <line x1="12" y1="9" x2="114" y2="32" stroke="#fed7aa" strokeWidth="1.5" />
                                            <text
                                                x="62"
                                                y="26"
                                                textAnchor="middle"
                                                fill="#1e3a8a"
                                                fontSize="18"
                                                fontWeight="700"
                                                fontFamily="ui-monospace, monospace"
                                                letterSpacing="1.5">
                                                {challenge.prompt}
                                            </text>
                                        </svg>
                                    ) : (
                                        <div className="w-[124px] h-[40px] rounded-lg border border-slate-200 bg-slate-100 animate-pulse shrink-0" />
                                    )}
                                    <input
                                        id="challengeAnswer"
                                        name="challengeAnswer"
                                        type="number"
                                        inputMode="numeric"
                                        value={challengeAnswer}
                                        onChange={(e) => setChallengeAnswer(e.target.value)}
                                        placeholder="Answer"
                                        required
                                        className="w-28 rounded-xl border border-border bg-white px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                                <Button
                                    type="submit"
                                    disabled={submitting}
                                    className="rounded-full px-8 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold shadow hover:scale-105 transition">
                                    {submitting ? "Sending..." : "Send Message"}
                                </Button>
                                <span className="text-sm text-gray-500">
                                    * Required fields
                                </span>
                            </div>
                        </form>
                    </div>
                </div>
            </section>

            {/* Footer Spacer */}

            {/* Footer */}
            <Footer />
        </div>
    );
};

export default Contact;
