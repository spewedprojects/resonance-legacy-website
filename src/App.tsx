import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { syncFromCloud, recordVisitorHit } from "@/lib/siteData";

import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Gallery from "./pages/Gallery";
import About from "./pages/About";
import Contact from "./pages/Contact";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";
import Login from "./pages/Login";
import AdminLayout from "./layouts/AdminLayout";
import Dashboard from "./pages/admin/Dashboard";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import BlogList from "./pages/admin/BlogList";
import BlogEditor from "./pages/admin/BlogEditor";
import BlogEditorPopout from "./pages/admin/BlogEditorPopout";
import ManageTeamAndAdvisory from "./pages/admin/ManageTeamAndAdvisory";
import ManageContact from "./pages/admin/ManageContact";
import ManageProgramsAndServices from "./pages/admin/ManageProgramsAndServices";
import ManageGallery from "./pages/admin/ManageGallery";
import ManageEvents from "./pages/admin/ManageEvents";
import EventEditor from "./pages/admin/EventEditor";
import ManageRegistrations from "./pages/admin/ManageRegistrations";
import ManagePageCopy from "./pages/admin/ManagePageCopy";
import ManageUsers from "./pages/admin/ManageUsers";
import AuditLog from "./pages/admin/AuditLog";
import MyAccount from "./pages/admin/MyAccount";
import Enquiries from "./pages/admin/Enquiries";
import AdminSettings from "./pages/admin/AdminSettings";
import Events from "./pages/Events";
import EventDetail from "./pages/EventDetail";

const queryClient = new QueryClient();

const App = () => {
    useEffect(() => {
        // Record unique visitor hit & page view analytics
        recordVisitorHit();

        // Asynchronously sync content from cloud backend if available
        syncFromCloud();

        // SPA redirect handler for static hosts (AWS S3 404 fallback)
        try {
            const redirectPath = sessionStorage.getItem("spa_redirect_path");
            if (redirectPath) {
                sessionStorage.removeItem("spa_redirect_path");
                window.history.replaceState(null, "", redirectPath);
            }
        } catch {
            // Ignore in restricted environments
        }
    }, []);

    return (
        <QueryClientProvider client={queryClient}>
        <TooltipProvider>
            <Toaster />
            <Sonner position="top-right" richColors />
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<Index />} />
                    <Route path="/gallery" element={<Gallery />} />
                    <Route path="/events" element={<Events />} />
                    <Route path="/events/:id" element={<EventDetail />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/blog" element={<Blog />} />
                    <Route path="/blog/:slug" element={<BlogPost />} />

                    <Route path="/admin/blogs/popout" element={<BlogEditorPopout />} />

                    <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={<Dashboard />} />
                        <Route path="programs" element={<ManageProgramsAndServices />} />
                        <Route path="services" element={<ManageProgramsAndServices />} />
                        <Route path="gallery" element={<ManageGallery />} />
                        <Route path="events" element={<ManageEvents />} />
                        <Route path="events/new" element={<EventEditor />} />
                        <Route path="events/edit/:id" element={<EventEditor />} />
                        <Route path="registrations" element={<ManageRegistrations />} />
                        <Route path="team" element={<ManageTeamAndAdvisory />} />
                        <Route path="advisory" element={<ManageTeamAndAdvisory />} />
                        <Route path="contact" element={<ManageContact />} />
                        <Route path="enquiries" element={<Enquiries />} />
                        <Route path="blogs" element={<BlogList />} />
                        <Route path="blogs/new" element={<BlogEditor />} />
                        <Route path="blogs/edit/:id" element={<BlogEditor />} />
                        <Route path="page-copy" element={<ManagePageCopy />} />
                        <Route path="users" element={<ManageUsers />} />
                        <Route path="audit" element={<AuditLog />} />
                        <Route path="settings" element={<AdminSettings />} />
                        <Route path="account" element={<MyAccount />} />
                    </Route>
                    {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                    <Route path="*" element={<NotFound />} />
                </Routes>
            </BrowserRouter>
        </TooltipProvider>
    </QueryClientProvider>
    );
};

export default App;
