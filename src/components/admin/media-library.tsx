'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, Loader2, Trash2 } from 'lucide-react';
import { Field, Input } from '@/components/ui/field';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { deleteMediaAction } from '@/actions/admin/media.actions';
import { formatDate } from '@/lib/utils';
import { IMAGE_ACCEPT, DOCUMENT_ACCEPT } from '@/lib/storage/policy';
import type { MediaRow } from '@/lib/admin/media-library-query';

export function MediaLibrary({ assets, canManage, total, page, pageSize, filtered }: {
    assets: MediaRow[]; canManage: boolean; total: number | null; page: number; pageSize: number; filtered: boolean;
}) {
    const router = useRouter();
    const [folder, setFolder] = useState('/');
    const [altText, setAltText] = useState('');
    const [tags, setTags] = useState('');
    const [uploading, setUploading] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const upload = async (file: File) => {
        if (!canManage || !window.confirm('This file will have a publicly accessible URL. Upload only material approved for public sharing. Continue?')) return;
        setUploading(true);
        setError(null);
        setNotice(null);

        const body = new FormData();
        body.append('file', file);
        body.append('visibility', 'public');
        body.append('folder', folder);
        body.append('altText', altText);
        body.append('tags', tags);

        try {
            const response = await fetch('/api/admin/upload', { method: 'POST', body });
            const data = (await response.json()) as { error?: string };
            if (!response.ok) setError(data.error ?? 'Upload failed.');
            else {
                setNotice(`${file.name} uploaded.${page > 1 || filtered ? ' Open the newest page or adjust filters to find it.' : ''}`);
                setAltText('');
                router.refresh();
            }
        } catch {
            setError('Upload failed. Check your connection and try again.');
        } finally {
            setUploading(false);
        }
    };

    const remove = (id: string) =>
        startTransition(async () => {
            if (!canManage || !window.confirm('Archive this media asset from the library? Existing public URLs remain accessible.')) return;
            const result = await deleteMediaAction(id);
            setNotice(result.ok ? (result.message ?? 'Archived.') : null);
            setError(result.ok ? null : result.error);
            router.refresh();
        });

    return (
        <div className="space-y-4">
            {canManage ? <section className="rounded-panel border border-line bg-white p-4 shadow-card">
                <h2 className="mb-1 text-[14px] font-extrabold text-navy-800">Upload public media</h2>
                <p className="mb-3 rounded-xl bg-amber-50 p-3 text-xs text-ink">Files are publicly accessible via their URLs. Do not upload student identifiers, private records or confidential documents. Format checks are not malware scanning.</p>

                <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Folder" htmlFor="media-folder" hint="Use paths such as /college/logos (letters, numbers, hyphens, underscores).">
                        <Input id="media-folder" maxLength={120} value={folder} onChange={(e) => setFolder(e.target.value)} />
                    </Field>
                    <Field label="Alt text" htmlFor="media-alt" hint="Required for accessibility on images">
                        <Input id="media-alt" maxLength={300} value={altText} onChange={(e) => setAltText(e.target.value)} />
                    </Field>
                    <Field label="Tags" htmlFor="media-tags" hint="Comma separated">
                        <Input id="media-tags" maxLength={840} value={tags} onChange={(e) => setTags(e.target.value)} />
                    </Field>
                </div>

                <Field
                    label="File"
                    htmlFor="media-file"
                    className="mt-3"
                    hint="JPEG, PNG, WebP or AVIF up to 5 MB; PDF, Word, Excel or CSV up to 15 MB. No SVG."
                >
                    <input
                        id="media-file"
                        type="file"
                        accept={IMAGE_ACCEPT + ',' + DOCUMENT_ACCEPT}
                        disabled={uploading}
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void upload(file);
                            e.target.value = '';
                        }}
                        className="block w-full rounded-[10px] border border-line bg-white px-3 py-2 text-[12.5px] file:mr-3 file:rounded-[8px] file:border-0 file:bg-navy file:px-3 file:py-1.5 file:text-[12px] file:font-bold file:text-white"
                    />
                </Field>

                {uploading ? (
                    <p className="mt-2 flex items-center gap-2 text-[12px] text-ink-soft">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                        Uploading…
                    </p>
                ) : null}
            </section> : null}
            {notice ? <p role="status" className="rounded-panel border border-green/25 bg-green-50 p-3 text-sm font-semibold text-green">{notice}</p> : null}
            {error ? <p role="alert" className="rounded-panel border border-red-100 bg-red-50 p-3 text-sm font-semibold text-red-alert">{error}</p> : null}

            <section className="rounded-panel border border-line bg-white p-4 shadow-card">
                <div className="mb-3 flex items-center gap-2">
                    <h2 className="text-[14px] font-extrabold text-navy-800">Library</h2>
                    {total !== null ? <Badge tone="neutral">{total.toLocaleString('en-IN')} {filtered ? 'matching assets' : 'assets'}</Badge> : null}
                    {pending ? <Loader2 className="h-4 w-4 animate-spin text-ink-soft" aria-hidden /> : null}
                </div>

                {total === null ? <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-ink-soft">The media library could not be read. No asset count has been inferred. Retry or change filters.</p>
                    : assets.length === 0 ? (
                    <EmptyState icon="Palette" title={total > 0 ? 'No assets on this page' : filtered ? 'No media match these filters' : 'No media uploaded yet'} />
                ) : (<>
                    <p className="mb-3 text-xs text-ink-soft">Showing {((page-1)*pageSize+1).toLocaleString('en-IN')}–{((page-1)*pageSize+assets.length).toLocaleString('en-IN')} of {total.toLocaleString('en-IN')} assets.</p>
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {assets.map((asset,index) => (
                            <li key={asset.id ?? 'legacy-'+index} className="overflow-hidden rounded-[12px] border border-line">
                                <div className="relative aspect-[4/3] bg-muted">
                                    {asset.kind === 'image' && asset.url ? (
                                        <Image
                                            src={asset.url}
                                            alt={asset.altText ?? asset.originalName}
                                            fill
                                            sizes="(min-width: 1024px) 20vw, 45vw"
                                            className="object-contain p-2"
                                        />
                                    ) : (
                                        <span className="flex h-full items-center justify-center text-[11px] font-bold uppercase text-ink-soft">
                                            {asset.mimeType.split('/')[1] ?? asset.kind}
                                        </span>
                                    )}
                                </div>

                                <div className="p-2">
                                    <p className="truncate text-[11.5px] font-bold text-ink">{asset.originalName}</p>
                                    <p className="text-[10px] text-ink-soft">
                                        {asset.sizeBytes === null ? 'Unknown size' : (asset.sizeBytes / 1024).toFixed(0) + ' KB'} • {formatDate(asset.createdAt)}
                                    </p>
                                    {!asset.url ? <Badge tone="amber" className="mt-1">Legacy URL unavailable</Badge> : null}
                                    {asset.usageCount > 0 ? (
                                        <Badge tone="green" className="mt-1">
                                            Recorded links ({asset.usageCount})
                                        </Badge>
                                    ) : null}

                                    {asset.id !== null ? <Link href={'/admin/media/references?id=' + encodeURIComponent(asset.id)} prefetch={false} aria-label={`Review references for ${asset.originalName}`} className="mt-1.5 inline-flex min-h-8 items-center text-[11px] font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-600">
                                        Review references
                                    </Link> : <p className="mt-1 text-xs text-ink-soft">Legacy identifier unavailable</p>}
                                    <div className="mt-1.5 flex items-center gap-1">
                                        <button
                                            type="button"
                                            disabled={!asset.url}
                                            onClick={async () => {
                                                if (!asset.url) return;
                                                try {
                                                    await navigator.clipboard.writeText(new URL(asset.url, window.location.origin).href);
                                                    setNotice('Public URL copied.');
                                                    setError(null);
                                                } catch { setError('Could not copy the URL.'); }
                                            }}
                                            className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-[7px] border border-line text-[10.5px] font-bold text-ink hover:border-navy-200"
                                        >
                                            <Copy className="h-3 w-3" aria-hidden />
                                            Copy URL
                                        </button>
                                        {canManage && asset.id !== null ? <button
                                            type="button"
                                            disabled={pending}
                                            title="Archive from library"
                                            aria-label={`Archive ${asset.originalName}`}
                                            onClick={() => { if (asset.id) remove(asset.id); }}
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-line text-ink-soft hover:border-red-alert/40 hover:text-red-alert"
                                        >
                                            <Trash2 className="h-3 w-3" aria-hidden />
                                        </button> : null}
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                </>)}
            </section>
        </div>
    );
}
