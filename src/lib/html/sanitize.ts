import 'server-only';
import sanitizeHtml from 'sanitize-html';
import { safeRichTextHref } from '@/lib/url';
import {
    ALLOWED_ATTRIBUTES,
    ALLOWED_SCHEMES,
    ALLOWED_TAGS,
    EMAIL_EXTRA_ATTRIBUTES,
    EMAIL_EXTRA_TAGS,
    TAG_REPLACEMENTS,
    isBlankHtml,
    type HtmlPolicy,
} from './policy';

/**
 * Authoritative HTML sanitiser. Runs on every write of admin-authored rich text.
 *
 * The browser editor also cleans content as it is typed and pasted, but that is a
 * convenience only — anything arriving at a Server Action is untrusted, including
 * a hand-crafted request that never went near the editor. This is the layer that
 * actually prevents stored XSS, which is why it lives behind `server-only` and is
 * applied inside the Zod schema rather than in the UI.
 */

/**
 * Tags whose *content* is discarded, not just unwrapped.
 * `textarea` and `option` are part of the library default and are kept here
 * because overriding `nonTextTags` replaces that default rather than extending it.
 */
const DISCARDED_TAGS = [
    'script',
    'style',
    'textarea',
    'option',
    'iframe',
    'object',
    'embed',
    'form',
    'input',
    'noscript',
];

/**
 * Rewrites `<a>` so an editor cannot create a link that reaches back into the
 * app or lends it ranking signal: `noopener` severs `window.opener`, and
 * `nofollow` stops arbitrary third parties inheriting authority. Internal links
 * keep their default behaviour so in-app navigation is not forced into a new tab.
 */
function transformAnchor(tagName: string, attribs: Record<string, string>) {
    const href = safeRichTextHref(attribs.href);
    if (!href) {
        const { href: _href, target: _target, rel: _rel, ...rest } = attribs;
        return { tagName, attribs: rest };
    }
    attribs = { ...attribs, href };
    const isExternal = /^https?:\/\//i.test(href);

    if (!isExternal) {
        const { target: _target, rel: _rel, ...internal } = attribs;
        return { tagName, attribs: internal };
    }

    return {
        tagName,
        attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer nofollow' },
    };
}

/**
 * `div`/`span` are unwrapped for web content but kept for email, where they are
 * the only available layout primitives.
 */
function transformHeading(tagName: string, attribs: Record<string, string>) {
    // Preserve editorial table-of-contents anchors, but not arbitrary attributes
    // or special DOM-clobbering names.
    const { id, ...rest } = attribs;
    const safeId = typeof id === 'string' && /^[a-z][a-z0-9-]{0,99}$/i.test(id)
        && !/^(?:constructor|prototype|__proto__|location|document|window|name|forms|images|attributes|children)$/i.test(id);
    return { tagName, attribs: safeId ? { ...rest, id } : rest };
}

function replacementsFor(policy: HtmlPolicy): Record<string, string> {
    const entries = Object.entries(TAG_REPLACEMENTS).filter(
        ([from, replacement]) =>
            replacement !== '' && !(policy === 'email' && (from === 'div' || from === 'span')),
    );
    return Object.fromEntries(entries);
}

function optionsFor(policy: HtmlPolicy): sanitizeHtml.IOptions {
    const isEmail = policy === 'email';

    return {
        allowedTags: [...ALLOWED_TAGS, ...(isEmail ? EMAIL_EXTRA_TAGS : [])],
        allowedAttributes: {
            ...Object.fromEntries(
                Object.entries(ALLOWED_ATTRIBUTES).map(([tag, attrs]) => [tag, [...attrs]]),
            ),
            ...(isEmail
                ? Object.fromEntries(
                    Object.entries(EMAIL_EXTRA_ATTRIBUTES).map(([tag, attrs]) => [
                        tag,
                        [...attrs, ...(ALLOWED_ATTRIBUTES[tag] ?? [])],
                    ]),
                )
                : {}),
        },
        allowedSchemes: [...ALLOWED_SCHEMES],
        // `//evil.com` would otherwise inherit the page's scheme and resolve.
        allowProtocolRelative: false,
        nonTextTags: DISCARDED_TAGS,
        // Even with `style` allowed, only these declarations survive — `style` is
        // otherwise a vector via `expression()` and `url(javascript:…)`.
        allowedStyles: isEmail
            ? {
                '*': {
                    color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i, /^[a-z-]+$/i],
                    'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i, /^[a-z-]+$/i],
                    'text-align': [/^(left|right|center|justify)$/],
                    'font-size': [/^\d+(\.\d+)?(px|em|rem|%|pt)$/],
                    'font-weight': [/^(normal|bold|[1-9]00)$/],
                    'font-family': [/^[\w\s,'"-]+$/],
                    padding: [/^[\d\s.]+(px|em|rem|%)?$/],
                    margin: [/^[\d\s.a-z]+$/],
                    border: [/^[\w\s#().,%-]+$/],
                    width: [/^\d+(\.\d+)?(px|em|rem|%)$/],
                    'line-height': [/^[\d.]+(px|em|rem|%)?$/],
                },
            }
            : undefined,
        transformTags: {
            // Unwrap presentational markup into its semantic equivalent rather
            // than deleting the words inside it.
            ...replacementsFor(policy),
            a: transformAnchor,
            h2: transformHeading, h3: transformHeading, h4: transformHeading,
            h1: (_, attribs) => transformHeading('h2', attribs),
            h5: (_, attribs) => transformHeading('h4', attribs),
            h6: (_, attribs) => transformHeading('h4', attribs),
        },
    };
}

const OPTIONS_BY_POLICY: Record<HtmlPolicy, sanitizeHtml.IOptions> = {
    web: optionsFor('web'),
    email: optionsFor('email'),
};

/**
 * Public display of older editor-authored image-only content. The web write
 * policy stays unchanged: arbitrary images, event attributes and embeds are
 * not accepted. Bundled brand assets and canonical local/public image-host
 * uploads are the only allowed image sources here.
 */
function safeDisplayImage(value: string | undefined): string | null {
    if (!value || value.length > 2000 || Array.from(value).some(char => char === '\\' || char.charCodeAt(0) <= 32)) return null;
    if (/^\/(?:brand|uploads)\/[a-z0-9_./-]+\.(?:png|jpe?g|webp|avif|gif|svg)$/i.test(value)
        && !value.includes('..') && !value.includes('//')
        && (!/\.svg$/i.test(value) || value.startsWith('/brand/'))) return value;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password && !url.port
            && url.hostname === 'res.cloudinary.com'
            && /^\/[a-z0-9_-]+\/image\/upload\//i.test(url.pathname)
            && /\.(?:png|jpe?g|webp|avif|gif)$/i.test(url.pathname) ? url.href : null;
    } catch { return null; }
}
const webDisplayOptions: sanitizeHtml.IOptions = {
    ...OPTIONS_BY_POLICY.web,
    allowedTags: [...ALLOWED_TAGS, 'img'],
    allowedAttributes: { ...OPTIONS_BY_POLICY.web.allowedAttributes,
        img: ['src', 'alt', 'width', 'height', 'loading', 'decoding', 'referrerpolicy'] },
    transformTags: {
        ...OPTIONS_BY_POLICY.web.transformTags,
        img: (_, attrs) => {
            const src = safeDisplayImage(attrs.src);
            if (!src) return { tagName: 'span', attribs: {} };
            const dimension = (value: string | undefined) => value && /^\d{1,4}$/.test(value) && Number(value) > 0 && Number(value) <= 4096 ? value : undefined;
            const width = dimension(attrs.width), height = dimension(attrs.height);
            return { tagName: 'img', attribs: { src, alt: (attrs.alt ?? '').slice(0, 500), loading: 'lazy',
                decoding: 'async', referrerpolicy: 'no-referrer', ...(width ? { width } : {}), ...(height ? { height } : {}) } };
        },
    },
};
export function sanitizeDisplayHtml(value: unknown): string | undefined {
    if (typeof value !== 'string' || !value.trim()) return undefined;
    const cleaned = sanitizeHtml(value, webDisplayOptions).trim();
    return !isBlankHtml(cleaned) || /<img\b/i.test(cleaned) ? cleaned : undefined;
}

/**
 * Sanitises one rich-text value.
 *
 * Returns `undefined` when the content is blank once markup is removed, so an
 * editor that was focused and then cleared stores nothing rather than the
 * `<p><br></p>` that `contentEditable` leaves behind.
 */
export function sanitizeRichText(value: unknown, policy: HtmlPolicy = 'web'): string | undefined {
    if (typeof value !== 'string' || value.trim() === '') return undefined;

    const cleaned = sanitizeHtml(value, OPTIONS_BY_POLICY[policy]).trim();

    return isBlankHtml(cleaned) ? undefined : cleaned;
}

/**
 * Strips every tag, leaving text. For values that must never carry markup —
 * plain-text settings, meta descriptions, headings.
 */
export function stripHtmlTags(value: unknown): string {
    if (typeof value !== 'string') return '';
    return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
}

export type ArticleHeading = {id:string; label:string; level:2|3|4};
type EditorialHeading = {id:string;label:string;level:number};
const articleHeadingTags = new Set(['h2','h3','h4']);
// Preserve safe existing deep links, but never let authored content duplicate
// the page's skip link, its own navigation/FAQ landmarks or reserved DOM names.
const articleReservedIds = ['main-content','article-on-this-page','article-body','article-faqs','site-header','site-footer',
    'constructor','prototype','__proto__','location','document','window','name','forms','images','attributes','children'];

function articleAnchorId(id:unknown):id is string {
    return typeof id==='string'&&/^[a-z][a-z0-9-]{0,99}$/i.test(id);
}

/** An article's navigation is derived from the exact rendered, sanitized body.
 * Keep safe first-occurrence editorial IDs (including inbound fragments). A
 * deterministic namespace handles missing IDs, duplicates and reserved names.
 * The parser, not regular expressions over untrusted HTML, identifies headings,
 * plain text and fragment links. This is display-only; CMS text stays intact. */
export function prepareArticleDisplay(value:unknown, editorial?:readonly EditorialHeading[], reservedIds:readonly string[]=[]):{
    html?:string; headings:ArticleHeading[]; ids:string[];
}{
    if(typeof value!=='string'||!value.trim())return {headings:[],ids:[]};
    const source:{id?:string;label:string;level:2|3|4;prefix:string;nested:boolean}[]=[];
    const open:number[]=[];
    const plainLabel=(value:string)=>value.replace(/\s+/g,' ').trim().slice(0,300);
    const textEntities:Record<string,string>={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"};
    const recordHeading=(tagName:string,attribs:Record<string,string>)=>{
        const safe=transformHeading(tagName,attribs);
        const parent=open.at(-1);
        if(parent!==undefined)source[parent].nested=true;
        open.push(source.length);
        source.push({id:articleAnchorId(safe.attribs.id)?safe.attribs.id:undefined,label:'',level:Number(tagName[1]) as 2|3|4,prefix:'',nested:false});
        return safe;
    };
    const first=sanitizeHtml(value,{
        ...webDisplayOptions,
        transformTags:{
            ...webDisplayOptions.transformTags,
            h2:recordHeading,h3:recordHeading,h4:recordHeading,
            h1:(_,attrs)=>recordHeading('h2',attrs),
            h5:(_,attrs)=>recordHeading('h4',attrs),
            h6:(_,attrs)=>recordHeading('h4',attrs),
        },
        textFilter(text){
            const position=open.at(-1);
            if(position!==undefined&&!source[position].nested&&source[position].prefix.length<300)
                source[position].prefix+=text.replace(/&(?:amp|lt|gt|quot|#39);/g,entity=>textEntities[entity]).slice(0,300);
            return text;
        },
        exclusiveFilter(frame){
            if(articleHeadingTags.has(frame.tag)){
                const position=open.pop();
                if(position!==undefined){
                    const item=source[position];
                    // Browsers close an outer heading when a malformed nested
                    // heading begins. Keep navigation in opening/document
                    // order and use the preceding text for the outer label.
                    item.label=plainLabel(item.nested?item.prefix:frame.text);
                }
            }
            return false;
        },
    }).trim();
    if(isBlankHtml(first)&&!/<img\b/i.test(first))return {headings:[],ids:[]};
    // All existing body IDs are reserved from new allocations, even if a
    // later heading happens to use our deterministic generated prefix.
    const originalIds=new Set(source.flatMap(row=>row.id?[row.id]:[]));
    const fixed=new Set([...articleReservedIds,...reservedIds]);
    const used=new Set(fixed);
    const byOriginalId=new Map<string,string>();
    const editorialLabels=new Map<string,string>();
    if(Array.isArray(editorial))for(const row of editorial){
        if(row&&articleAnchorId(row.id)&&typeof row.label==='string'&&row.label.trim()&&!editorialLabels.has(row.id))
            editorialLabels.set(row.id,row.label.replace(/\s+/g,' ').trim().slice(0,300));
    }
    let nextGenerated=1;
    const planned=source.map((row,index)=>{
        let id=row.id;
        if(!id||used.has(id)||articleReservedIds.includes(id.toLowerCase())){
            let number=Math.max(index+1,nextGenerated);
            do {id='article-heading-'+number++;} while(used.has(id)||originalIds.has(id));
            nextGenerated=number;
        }
        used.add(id);
        const isFirst=Boolean(row.id&&!byOriginalId.has(row.id));
        if(row.id&&isFirst)byOriginalId.set(row.id,id);
        return {id,level:row.level,label:(isFirst&&row.id?editorialLabels.get(row.id):undefined)||row.label};
    });
    let position=0;
    const heading=(tagName:string,attribs:Record<string,string>)=>{
        const row=planned[position++];
        return {tagName,attribs:row?{id:row.id,tabindex:'-1'}:attribs};
    };
    const html=sanitizeHtml(first,{
        ...webDisplayOptions,
        allowedAttributes:{...webDisplayOptions.allowedAttributes,h2:['id','tabindex'],h3:['id','tabindex'],h4:['id','tabindex']},
        transformTags:{
            ...webDisplayOptions.transformTags,
            h2:heading,h3:heading,h4:heading,
            a:(tagName,attribs)=>{
                const safe=transformAnchor(tagName,attribs);
                const href=safe.attribs.href;
                if(href?.startsWith('#')){
                    try{
                        const id=decodeURIComponent(href.slice(1)),target=byOriginalId.get(id);
                        if(target)return {...safe,attribs:{...safe.attribs,href:'#'+target}};
                    }catch{/* malformed fragment stays under the original safe link policy */}
                }
                return safe;
            },
        },
    }).trim();
    return {html,headings:planned.filter(row=>row.label),ids:planned.map(row=>row.id)};
}
