import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import authService from "../../services/AuthService";
import { KeyRound, Lock, CheckCircle2, ChevronLeft } from "lucide-react";
import PasswordToggle from "../../components/common/PasswordToggle";

const PasswordInput = ({ value, onChange, placeholder }) => {
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                <Lock className="h-5 w-5" strokeWidth={2}/>
            </div>
            <input
                type={showPassword ? "text" : "password"}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className="w-full h-12 pl-12 pr-12 border-2 border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-purple-400 focus:bg-white"
            />
            <PasswordToggle
                visible={showPassword}
                onToggle={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-4"
            />
        </div>
    );
};

const ResetPasswordPage = () => {
    const { token } = useParams();
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (newPassword.length < 6) {
            setError("The password must be at least 6 characters.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("The new password is not the same as the confirm password.");
            return;
        }

        setLoading(true);

        try {
            await authService.resetPassword(token, newPassword, confirmPassword);
            setSuccess(true);
            
        } catch (error) {
            setError(error.error || error.message || "Failed to reset the password. Please try again.");

        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="relative min-h-screen bg-white flex items-center justify-center px-4">
            <div className="absolute top-0 left-0 w-full h-1/2 bg-purple-600" />

            <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-10">
                {!success ? (
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="flex flex-col items-center gap-4 text-center">
                            <div className="w-20 h-20 rounded-full bg-purple-50 flex items-center justify-center">
                                <KeyRound className="w-11 h-11 text-purple-600" strokeWidth={2} />
                            </div>
                            <h1 className="text-2xl font-bold text-slate-900">Reset Password</h1>
                            <p className="text-sm text-slate-500">Enter your password below.</p>
                        </div>

                        <div className="space-y-3">
                            <PasswordInput value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New Password" />
                            <PasswordInput value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm Password"/>
                            {error && <p className="text-sm text-red-600">{error}</p>}
                        </div>

                        <button 
                            type="submit" 
                            disabled={loading}
                            className="w-full h-12 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors duration-200"
                        >
                            {loading ? (
                                <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
                            ) : "Submit" }
                        </button>
                        
                        <Link to="/login" className="flex items-center justify-center gap-1 text-sm text-slate-500 hover:text-purple-600 transition-colors">
                            <ChevronLeft className="w-4 h-4" /> Back to Login
                        </Link>
                    </form>
                ) : (
                    <div className="space-y-6 text-center">
                        <div className="flex justify-center">
                            <div className="w-20 h-20 rounded-full bg-purple-50 flex items-center justify-center">
                                <CheckCircle2 className="w-12 h-12 text-purple-600" strokeWidth={2} />
                            </div>
                        </div>
                        <h1 className="text-2xl font-bold text-slate-900">Password Reset Successful.</h1>
                        <p className="text-sm text-slate-500">
                            Password has been updated. You can close this page and sign in your new password.
                        </p>
                        <Link 
                            to="/login"
                            className="w-full h-12 flex items-center justify-center bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold rounded-xl transition-colors duration-200"
                        >
                            Back to Login
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ResetPasswordPage;