import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
    login,
    setupInitialAdmin,
    resetPasswordWithMasterKey,
    hasAnyAdminUser,
    MIN_PASSWORD_LENGTH,
} from "@/lib/auth";
import { toast } from "sonner";
import {
    Lock,
    KeyRound,
    Eye,
    EyeOff,
    ArrowLeft,
    ShieldCheck,
    Sparkles,
    AlertCircle,
    Loader2,
    Mail,
    User,
} from "lucide-react";

type AuthMode = "login" | "setup" | "reset";

const Login = () => {
    const navigate = useNavigate();
    const [needsSetup, setNeedsSetup] = useState<boolean>(() => !hasAnyAdminUser());
    const [mode, setMode] = useState<AuthMode>(() => (!hasAnyAdminUser() ? "setup" : "login"));

    const [isLoading, setIsLoading] = useState(false);
    const [email, setEmail] = useState("");
    const [fullName, setFullName] = useState("");
    const [password, setPassword] = useState("");
    const [masterKey, setMasterKey] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [showMasterKey, setShowMasterKey] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);

    useEffect(() => {
        const missing = !hasAnyAdminUser();
        setNeedsSetup(missing);
        if (missing) setMode("setup");
    }, []);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim() || !password) {
            toast.error("Please enter your email and password");
            return;
        }
        setIsLoading(true);
        try {
            const res = await login(email.trim(), password);
            if (!res.error) {
                toast.success(
                    res.user?.name ? `Welcome back, ${res.user.name}!` : "Signed in!",
                );
                navigate("/admin");
            } else if (res.needsSetup) {
                setNeedsSetup(true);
                setMode("setup");
                toast.info(res.error);
            } else {
                toast.error(res.error);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleInitialSetup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            toast.error("Passwords do not match");
            return;
        }
        setIsLoading(true);
        try {
            const res = await setupInitialAdmin({
                masterKey: masterKey.trim(),
                name: fullName.trim(),
                email: email.trim(),
                password: newPassword,
            });
            if (res.success) {
                toast.success(res.message);
                setNeedsSetup(false);
                navigate("/admin");
            } else {
                toast.error(res.message);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleEmergencyReset = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            toast.error("Passwords do not match");
            return;
        }
        setIsLoading(true);
        try {
            const res = await resetPasswordWithMasterKey(
                masterKey.trim(),
                newPassword,
                email.trim() || undefined,
            );
            if (res.success) {
                toast.success(res.message);
                navigate("/admin");
            } else {
                toast.error(res.message);
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-4">
            <div className="w-full max-w-md">
                <div className="mb-4 text-center sm:text-left">
                    <Link
                        to="/"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-200 hover:text-white transition-colors">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to Website
                    </Link>
                </div>

                <Card className="border-slate-800 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl overflow-hidden">
                    <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white p-6 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center mx-auto mb-3">
                            {mode === "setup" ? (
                                <ShieldCheck className="w-6 h-6 text-orange-400" />
                            ) : mode === "reset" ? (
                                <KeyRound className="w-6 h-6 text-orange-400" />
                            ) : (
                                <Lock className="w-6 h-6 text-orange-400" />
                            )}
                        </div>
                        <h1 className="text-xl font-bold tracking-tight">
                            {mode === "setup"
                                ? "Initial Super Admin Setup"
                                : mode === "reset"
                                  ? "Master Key Recovery"
                                  : "Resonance Admin Portal"}
                        </h1>
                        <p className="text-blue-200 text-xs mt-1 max-w-xs mx-auto">
                            {mode === "setup"
                                ? "Create your primary Super Admin login using your Master Setup Key."
                                : mode === "reset"
                                  ? "Reset an account password using your Master Key."
                                  : "Sign in with the email and password issued by your Super Admin."}
                        </p>
                    </div>

                    <CardContent className="p-6">
                        {mode === "setup" ? (
                            <form onSubmit={handleInitialSetup} className="space-y-3.5">
                                <div className="p-3 bg-blue-50/80 border border-blue-200/70 rounded-xl text-xs text-blue-900 space-y-1">
                                    <div className="font-bold flex items-center gap-1.5 text-blue-950">
                                        <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                                        First-Time Multi-User Setup
                                    </div>
                                    <p className="text-[11px] text-blue-800">
                                        Once created, only registered emails and passwords can sign in.
                                    </p>
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="v-setup-mk" className="text-xs font-bold text-slate-700">Master Setup Key *</Label>
                                    <div className="relative">
                                        <Input
                                            id="v-setup-mk"
                                            type={showMasterKey ? "text" : "password"}
                                            value={masterKey}
                                            onChange={(e) => setMasterKey(e.target.value)}
                                            className="pr-10 rounded-xl text-xs font-mono"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowMasterKey(!showMasterKey)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                                            {showMasterKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="v-setup-name" className="text-xs font-bold text-slate-700">Full Name *</Label>
                                    <div className="relative">
                                        <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <Input
                                            id="v-setup-name"
                                            value={fullName}
                                            onChange={(e) => setFullName(e.target.value)}
                                            placeholder="e.g. Rajesh Kharat"
                                            className="pl-9 rounded-xl text-xs"
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="v-setup-email" className="text-xs font-bold text-slate-700">Email (Login ID) *</Label>
                                    <div className="relative">
                                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <Input
                                            id="v-setup-email"
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="admin@theresonance.co.in"
                                            className="pl-9 rounded-xl text-xs"
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="v-setup-pwd" className="text-xs font-bold text-slate-700">
                                        Password * (min {MIN_PASSWORD_LENGTH} chars)
                                    </Label>
                                    <div className="relative">
                                        <Input
                                            id="v-setup-pwd"
                                            type={showNewPassword ? "text" : "password"}
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            className="pr-10 rounded-xl text-xs"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowNewPassword(!showNewPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="v-setup-cpwd" className="text-xs font-bold text-slate-700">Confirm Password *</Label>
                                    <Input
                                        id="v-setup-cpwd"
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="rounded-xl text-xs"
                                        required
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    disabled={isLoading}
                                    className="w-full bg-gradient-to-r from-orange-500 to-red-600 text-white rounded-xl py-2.5 text-xs font-semibold">
                                    {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-1.5" />}
                                    Create Super Admin &amp; Launch
                                </Button>
                                {!needsSetup && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={() => setMode("login")}
                                        className="w-full text-xs">
                                        Back to sign in
                                    </Button>
                                )}
                            </form>
                        ) : mode === "login" ? (
                            <form onSubmit={handleLogin} className="space-y-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="v-login-email" className="text-xs font-bold text-slate-700">Email Address</Label>
                                    <div className="relative">
                                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <Input
                                            id="v-login-email"
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="you@theresonance.co.in"
                                            className="pl-9 rounded-xl text-xs"
                                            autoFocus
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="v-login-pwd" className="text-xs font-bold text-slate-700">Password</Label>
                                        <button
                                            type="button"
                                            onClick={() => setMode("reset")}
                                            className="text-xs text-blue-600 font-semibold">
                                            Forgot / Reset?
                                        </button>
                                    </div>
                                    <div className="relative">
                                        <Input
                                            id="v-login-pwd"
                                            type={showPassword ? "text" : "password"}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className="pr-10 rounded-xl text-xs"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>
                                <Button
                                    type="submit"
                                    disabled={isLoading}
                                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-xl py-2.5 text-sm font-semibold">
                                    {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-1.5" />}
                                    Sign In to Admin Portal
                                </Button>
                                <p className="text-[11px] text-slate-500 text-center border-t border-slate-100 pt-2">
                                    Tracked by persistent device ID — changing networks won&apos;t create duplicate sessions.
                                </p>
                            </form>
                        ) : (
                            <form onSubmit={handleEmergencyReset} className="space-y-3.5">
                                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                                    <div className="font-bold flex items-center gap-1.5">
                                        <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                                        Master Key Emergency Recovery
                                    </div>
                                </div>
                                <Input
                                    type={showMasterKey ? "text" : "password"}
                                    placeholder="Master Verification Key"
                                    value={masterKey}
                                    onChange={(e) => setMasterKey(e.target.value)}
                                    className="rounded-xl text-xs font-mono"
                                    required
                                />
                                <Input
                                    type="email"
                                    placeholder="Target Email (blank for Super Admin)"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="rounded-xl text-xs"
                                />
                                <Input
                                    type="password"
                                    placeholder={`New Password (min ${MIN_PASSWORD_LENGTH} chars)`}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    className="rounded-xl text-xs"
                                    required
                                />
                                <Input
                                    type="password"
                                    placeholder="Confirm New Password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    className="rounded-xl text-xs"
                                    required
                                />
                                <Button type="submit" disabled={isLoading} className="w-full bg-orange-600 text-white rounded-xl text-xs font-semibold">
                                    Reset Password &amp; Sign In
                                </Button>
                                <Button type="button" variant="outline" onClick={() => setMode("login")} className="w-full rounded-xl text-xs">
                                    Back to Sign In
                                </Button>
                            </form>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default Login;
