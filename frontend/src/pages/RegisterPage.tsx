import { zodResolver } from '@hookform/resolvers/zod';
import { QrCode, Ticket, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const registerFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type RegisterFormValues = z.infer<typeof registerFormSchema>;

export function RegisterPage() {
  const { register: registerAccount, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });

  if (isAuthenticated) {
    return <Navigate to="/events" replace />;
  }

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount(values);
      showToast('Account created successfully. Please log in.', 'success');
      navigate('/login');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Registration failed.'));
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#E7E2DA] bg-white shadow-sm lg:grid-cols-12">
        <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#121113] p-8 text-[#FAF8F5]">
          <img
            src="/posters/indie-acoustic.jpg"
            alt="Indie acoustic concert spotlight"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121113] via-[#121113]/75 to-[#121113]/70" />

          <div className="relative space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
              Join StagePass India
            </div>
            <h2 className="text-2xl font-bold leading-snug text-white">
              Your seats and QR passes in one place.
            </h2>
            <p className="text-sm text-[#D6CFC4] leading-relaxed">
              Register in seconds to reserve tickets in INR, cancel eligible bookings, and reissue
              your personal QR pass anytime before check-in.
            </p>
          </div>

          <div className="relative rounded-xl border border-white/15 bg-white/10 p-4 text-xs text-[#E7E2DA] backdrop-blur-xs">
            <p className="flex items-center gap-2 font-semibold text-white">
              <QrCode className="h-4 w-4 text-[#E05A47]" />
              One Ticket, One Unique QR
            </p>
            <p className="mt-1 text-[#D6CFC4]">
              Multi-ticket bookings automatically issue separate digital passes with unique token
              hashes.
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
                Create your account
              </h1>
              <p className="mt-1 text-sm text-[#57534E]">
                Join StagePass to discover and book upcoming live events
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5" noValidate>
              <div>
                <label htmlFor="register-name" className="block text-sm font-medium text-[#141416]">
                  Full Name
                </label>
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  {...register('name')}
                  placeholder="Alice Johnson"
                  className="mt-1.5 w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#141416] placeholder:text-[#8A837A] focus:border-[#141416] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/20"
                />
                {errors.name ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="register-email"
                  className="block text-sm font-medium text-[#141416]"
                >
                  Email Address
                </label>
                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  placeholder="alice@example.com"
                  className="mt-1.5 w-full rounded-lg border border-[#D6CFC4] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#141416] placeholder:text-[#8A837A] focus:border-[#141416] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C83E2B]/20"
                />
                {errors.email ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="register-password"
                  className="block text-sm font-medium text-[#141416]"
                >
                  Password
                </label>
                <input
                  id="register-password"
                  type="password"
                  autoComplete="new-password"
                  {...register('password')}
                  placeholder="Minimum 8 characters"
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
                <UserPlus className="h-4 w-4" />
                {isSubmitting ? 'Creating account...' : 'Create Account'}
              </button>
            </form>

            <p className="mt-6 text-center sm:text-left text-sm text-[#57534E]">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-[#C83E2B] hover:text-[#AE3221]">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
