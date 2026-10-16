import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import authService from '../../services/AuthService';
import { AlertCircle, Mail, MailCheck, ChevronLeft } from 'lucide-react';

const ForgotPasswordPage = () => {
    const location = useLocation();
    const [email, setEmail] = useState(location.state?.email || '');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [emailSent, setEmailSent] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!email.trim()) {
            setError("Please enter your email to reset your password.");
            return;
        }

        setLoading(true);

        try {
            await authService.forgotPassword(email.trim());
            setEmailSent(true);
            
        } catch (error) {
            setError(error.error || error.message || "Fail to send the reset password link. Please try again.");

        } finally {
            setLoading(false);
        }
    };

    return (
        <div className='relative min-h-screen bg-white flex items-center justify-center px-4'>
            {/* Purple Half Section */}
            <div className='absolute top-0 left-0 w-full h-1/2 bg-purple-600'/>

            <div className='relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-10'>
                {!emailSent ? (
                    <form onSubmit={handleSubmit} className='space-y-6'>
                        <div className='flex flex-col items-center gap-4 text-center'>
                            <div className='w-20 h-20 rounded-full bg-purple-50 flex items-center justify-center'>
                                <AlertCircle className='w-12 h-12 text-purple-600' strokeWidth={2} />
                            </div>

                            <h1 className='text-2xl font-bold text-slate-900'>Forgot Password</h1>
                            <p className='text-sm text-slate-500'>
                                Enter your email and we'll send you a link to reset your password.
                            </p>
                        </div>

                        <div className='space-y-2'>
                            <div className='relative'>
                                <div className='absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400'>
                                    <Mail className='h-5 w-5' strokeWidth={2} />
                                </div>
                                <input 
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder='you@example.com'
                                    className='w-full h-12 pl-12 pr-4 border-2 border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 text-sm font-medium focus:outline-none focus:border-purple-400 focus:bg-white'
                                />
                            </div>
                            {error && <p className='text-sm text-red-600'>{error}</p>}
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className='w-full h-12 flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors duration-200'
                        >
                            {loading ? (
                                <><div className='w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin'/>Sending...</>
                            ) : 'Submit'}
                        </button>

                        <Link to="/login" className='flex items-center justify-center gap-1 text-sm text-slate-500 hover:text-purple-600 transition-colors'>
                            <ChevronLeft className='w-4 h-4'/> Back to Login
                        </Link>

                    </form>
                ) : (
                    <div className='space-y-6 text-center'>
                        <div className='flex justify-center'>
                            <div className='w-20 h-20 rounded-full bg-green-50 flex items-center justify-center'>
                                <MailCheck className='w-12 h-12 text-green-600' strokeWidth={2} />
                            </div>
                        </div>
                        <h1 className='text-2xl font-bold text-slate-900'>Check Your Email</h1>
                        <p className='text-sm text-slate-500'>
                            We have sent the password reset instruction to <span className='font-semibold text-slate-700'>{email}</span>.
                            The link will be expire in 15 minutes.
                        </p>
                        <p className='text-xs text-slate-400'>Didn't receive the email? Check your spam folder or {' '}
                            <button
                                onClick={() => setEmailSent(false)}
                                className='text-purple-600 font-semibold hover:underline'
                            >
                                Try Again
                            </button>
                        </p>
                        <Link to="/login" className='flex items-center justify-center gap-1 text-sm text-slate-500 hover:text-purple-600 transition-colors'>
                            <ChevronLeft className='w-4 h-4' /> Back to Login
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ForgotPasswordPage;