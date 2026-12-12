import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, ShieldCheck, Ticket } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  if (isAuthenticated) {
    const defaultDestination = user?.role === 'ADMIN' ? '/admin' : '/events';
    return <Navigate to={fromPath ?? defaultDestination} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const loggedInUser = await login(values);
      showToast(`Welcome back, ${loggedInUser.name}!`, 'success');
      navigate(fromPath ?? (loggedInUser.role === 'ADMIN' ? '/admin' : '/events'), {
        replace: true,
      });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Invalid email or password.'));
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#E7E2DA] bg-white shadow-sm lg:grid-cols-12">
        <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#121113] p-8 text-[#FAF8F5]">
          <img
            src="/posters/mumbai-jazz.jpg"
            alt="Mumbai Jazz live stage"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121113] via-[#121113]/75 to-[#121113]/70" />

          <div className="relative space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
              StagePass Member Access
            </div>
            <h2 className="text-2xl font-bold leading-snug text-white">
              Live shows, locked seats, instant QR passes.
            </h2>
            <p className="text-sm text-[#D6CFC4] leading-relaxed">
              Sign in to browse live seat inventory across India, check out with simulated UPI,
              Card, or Net Banking, and manage your digital passes.
            </p>
          </div>

          <div className="relative rounded-xl border border-white/15 bg-white/10 p-4 text-xs text-[#E7E2DA] backdrop-blur-xs">
            <p className="flex items-center gap-2 font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-[#E05A47]" />
              Role-Protected Access
            </p>
            <p className="mt-1 text-[#D6CFC4]">
              Attendees manage bookings and QR tickets; Organizers access live analytics and gate
              check-in scanning.
            </p>
          </div>
        </div>

        <div className="p-7 sm:p-10 lg:col-span-7 flex items-center justify-center">
          <div className="w-full max-w-md">
            <div className="text-center sm:text-left">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#121113] text-white">
                <Ticket className="h-5 w-5 text-[#E05A47]" />
              </div>
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#141416]">
                Sign in to StagePass
              </h1>
              <p className="mt-1 text-sm text-[#57534E]">
                Access upcoming events, bookings, and digital QR passes
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
              <div>
                <label htmlFor="login-email" className="block text-sm font-medium text-[#141416]">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#141416] placeholder:text-[#8A837A] focus:border-[#141416] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/20"
                />
                {errors.email ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-[#141416]">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  {...register('password')}
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#141416] placeholder:text-[#8A837A] focus:border-[#141416] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/20"
                />
                {errors.password ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                ) : null}
              </div>

              {serverError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  {serverError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C83E2B] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#AE3221] disabled:opacity-50 transition-colors"
              >
                <LogIn className="h-4 w-4" />
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-center sm:text-left text-sm text-[#57534E]">
              New to StagePass?{' '}
              <Link to="/register" className="font-semibold text-[#C83E2B] hover:text-[#AE3221]">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
