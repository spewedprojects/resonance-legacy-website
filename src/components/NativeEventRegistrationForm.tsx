import React, { useEffect, useState } from "react";
import { CheckCircle2, Ticket, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
    addEventRegistration,
    getRegistrationCountsByEvent,
    type ResonanceEvent,
} from "@/lib/siteData";

export default function NativeEventRegistrationForm({
    event,
    isPast,
}: {
    event: ResonanceEvent;
    isPast: boolean;
}) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [organization, setOrganization] = useState("");
    const [designation, setDesignation] = useState("");
    const [notes, setNotes] = useState("");
    const [website, setWebsite] = useState("");
    const [confirmed, setConfirmed] = useState("");

    const count = getRegistrationCountsByEvent()[event.id] || 0;
    const cap =
        typeof event.registrationCapacity === "number" && event.registrationCapacity > 0
            ? event.registrationCapacity
            : null;
    const isFull = cap !== null && count >= cap;
    const isClosed = isPast || Boolean(event.registrationsClosed) || isFull;

    useEffect(() => {
        if (typeof window !== "undefined" && window.location.hash === "#register-form") {
            const el = document.getElementById("register-form");
            if (el) {
                window.setTimeout(() => {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 100);
            }
        }
    }, []);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (website.trim()) return;
        const res = addEventRegistration({
            eventId: event.id,
            eventTitle: event.title,
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            organization: organization.trim(),
            designation: designation.trim(),
            notes: notes.trim(),
        });
        if (res.ok) {
            setConfirmed(res.message);
            toast.success("Registration confirmed!");
        } else {
            toast.error(res.message);
        }
    };

    return (
        <section id="register-form" className="scroll-mt-24 bg-white rounded-3xl p-6 sm:p-8 border border-blue-200/80 shadow-sm space-y-5">
            <div className="space-y-1 border-b border-slate-100 pb-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-orange-100 text-orange-800 text-xs font-bold rounded-full uppercase tracking-wider">
                    <Ticket className="w-3.5 h-3.5" /> Direct Registration
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-blue-950">
                    Register for {event.title}
                </h2>
            </div>

            {confirmed ? (
                <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                    <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                    <p className="text-sm font-semibold text-emerald-900">{confirmed}</p>
                </div>
            ) : isClosed ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs text-slate-700">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <span>{isFull ? "All seats are filled." : "Registrations for this event are closed."}</span>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden="true" tabIndex={-1} />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1"><Label htmlFor="reg-name" className="text-xs font-semibold">Full Name *</Label><Input id="reg-name" value={name} onChange={(e) => setName(e.target.value)} required className="rounded-xl text-sm" /></div>
                        <div className="space-y-1"><Label className="text-xs font-semibold">Email *</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="rounded-xl text-sm" /></div>
                        <div className="space-y-1"><Label className="text-xs font-semibold">Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl text-sm" /></div>
                        <div className="space-y-1"><Label className="text-xs font-semibold">Organization / College</Label><Input value={organization} onChange={(e) => setOrganization(e.target.value)} className="rounded-xl text-sm" /></div>
                        <div className="space-y-1 sm:col-span-2"><Label className="text-xs font-semibold">Designation / Course</Label><Input value={designation} onChange={(e) => setDesignation(e.target.value)} className="rounded-xl text-sm" /></div>
                        <div className="space-y-1 sm:col-span-2"><Label className="text-xs font-semibold">Notes (optional)</Label><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="rounded-xl text-sm" /></div>
                    </div>
                    <Button type="submit" className="rounded-full bg-gradient-to-r from-orange-500 to-red-600 text-white font-bold px-8">
                        <Ticket className="w-4 h-4 mr-2" /> Confirm Registration
                    </Button>
                </form>
            )}
        </section>
    );
}
