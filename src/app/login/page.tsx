import { authMode } from '@/lib/session';
import { LoginForm } from './login-form';

export const metadata = { title: 'Prijava · PeakSpin Admin' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="flex min-h-[80vh] w-full items-center justify-center">
      <LoginForm next={next ?? '/'} mode={authMode()} />
    </div>
  );
}
