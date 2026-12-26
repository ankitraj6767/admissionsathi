'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { withdrawLoanEnquiryAction } from '@/actions/loan-enquiry.actions';
import { Button } from '@/components/ui/button';

export function LoanEnquiryWithdrawal({ enquiryId, revision }: { enquiryId: string; revision: string }) {
    const router = useRouter();
    const [confirming, setConfirming] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();
    const [withdrawn, setWithdrawn] = useState(false);
    const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
    const stale = confirming !== null && confirming !== revision;
    if (withdrawn) return <p role="status" className="mt-3 text-sm font-semibold text-navy-800">{message?.text ?? 'Your internal loan guidance enquiry was withdrawn.'}</p>;
    return <div className="mt-3 space-y-2">
        {confirming === null ? <Button type="button" variant="outline" size="md" onClick={() => { setConfirming(revision); setMessage(null); }}>Withdraw guidance enquiry</Button> : (
            <div className="space-y-2 rounded-xl border border-line bg-navy-50/50 p-3">
                <p className="text-sm font-semibold text-navy-900">Withdraw only this Admission Sathi loan guidance enquiry?</p>
                <p className="text-xs leading-relaxed text-ink-soft">This closes the internal enquiry and clears its recorded follow-up. Your history remains. It does not cancel any lender application, existing counselling booking, previous messages, or change your account-wide contact preferences.</p>
                {stale && <p role="alert" className="text-xs font-semibold text-red-alert">Enquiry details changed. Close this confirmation and review the current request.</p>}
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="danger" size="md" disabled={pending || stale} loading={pending} onClick={() => {
                        if (stale || pending || !confirming) return;
                        startTransition(async () => {
                            setMessage(null);
                            try {
                                const result = await withdrawLoanEnquiryAction({ enquiryId, expectedRevision: confirming });
                                if (!result.ok) { setMessage({ error: true, text: result.error }); return; }
                                setWithdrawn(true);
                                setMessage({ error: false, text: 'Your internal guidance enquiry was withdrawn. Acknowledgements from the earlier request may still arrive; check separate bookings and lender requests independently.' });
                                router.refresh();
                            } catch { setMessage({ error: true, text: 'Could not confirm the withdrawal. Refresh your enquiries before trying again.' }); }
                        });
                    }}>Confirm withdrawal</Button>
                    <Button type="button" variant="outline" size="md" disabled={pending} onClick={() => { setConfirming(null); setMessage(null); }}>Keep enquiry</Button>
                </div>
            </div>
        )}
        {message ? <div className="space-y-2">
            <p role={message.error ? 'alert' : 'status'} className="text-sm text-ink">{message.text}</p>
            {message.error ? <Button type="button" variant="outlineNavy" size="md" onClick={() => router.refresh()}>Refresh enquiry status</Button> : null}
        </div> : null}
    </div>;
}
