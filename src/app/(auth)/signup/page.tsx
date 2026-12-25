import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/auth/session';
import { getAuthenticatedHomePath } from '@/lib/auth/rbac';
import { SignupForm } from '@/components/auth/signup-form';
import { buildMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildMetadata({
    title: 'Create your account',
    description: 'Create a free Admission Sathi account to save colleges and track counselling.',
    path: '/signup',
    noIndex: true,
});

export default async function SignupPage() {
    const actor = await getCurrentActor();
    if (actor) redirect(getAuthenticatedHomePath(actor.roles));
    return <SignupForm />;
}
