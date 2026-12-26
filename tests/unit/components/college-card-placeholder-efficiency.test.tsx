// @vitest-environment jsdom
import { render, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CollegeCard } from '@/components/colleges/college-card-view';
import type { CollegeCardData } from '@/components/colleges/college-card';

const calls=vi.hoisted(()=>({image:vi.fn()}));
vi.mock('next/image',()=>({
    default: (props:{src:string;alt:string;width:number;height:number;className?:string;unoptimized?:boolean})=>{
        calls.image(props);
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={props.src} alt={props.alt} width={props.width} height={props.height} className={props.className} data-next-image="true"/>;
    },
}));
vi.mock('@/components/ui/intent-link',()=>({
    IntentLink: ({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>,
}));
vi.mock('@/components/colleges/college-card-actions',()=>({
    CollegeCardActions: ({name}:{name:string})=><button type="button" aria-label={'Compare '+name}>Compare</button>,
}));
const card=(index:number,logoUrl?:string):CollegeCardData=>({
    id:'fixture-'+index,slug:'fixture-'+index,name:'Fixture College '+index,cityName:'Delhi',stateName:'Delhi',
    ownership:'Government',approvals:[],accreditation:[],logoUrl,
});
beforeEach(()=>calls.image.mockClear());
describe('college placeholder component efficiency',()=>{
    it('renders twelve native decorative cached SVGs without mounting twelve Next Image components',()=>{
        const {container}=render(<>{Array.from({length:12},(_,index)=><CollegeCard college={card(index)} key={index}/>)}</>);
        expect(calls.image).not.toHaveBeenCalled();
        const articles=container.querySelectorAll('article');
        expect(articles).toHaveLength(12);
        for(let index=0;index<articles.length;index++){
            const article=articles[index]!;
            const image=article.querySelector('img')!;
            expect(image).toHaveAttribute('src','/brand/college-placeholder.svg');
            expect(image).toHaveAttribute('alt','');
            expect(image).toHaveAttribute('aria-hidden','true');
            expect(image).toHaveAttribute('width','56');expect(image).toHaveAttribute('height','56');
            expect(image).toHaveAttribute('loading','lazy');expect(image).toHaveAttribute('decoding','async');
            expect(image).toHaveClass('h-14','w-14','object-contain','p-1');
            expect(within(article).getByRole('link',{name:/Fixture College/})).toHaveAttribute('href','/colleges/fixture-'+index);
            expect(within(article).getByRole('button',{name:'Compare Fixture College '+index})).toBeInTheDocument();
        }
    });
    it('keeps authorized CMS logos optimized/direct and fails closed on source-only or unsafe URLs',()=>{
        const optimized='https://res.cloudinary.com/example/image/upload/logo.jpg';
        const direct='https://i.ytimg.com/vi/fixture/default.jpg';
        const {container}=render(<><CollegeCard college={card(0,optimized)}/><CollegeCard college={card(1,direct)}/><CollegeCard college={card(2,'https://unapproved.example/logo.jpg')}/><CollegeCard college={card(3,'javascript:alert(1)')}/></>);
        expect(calls.image).toHaveBeenCalledTimes(2);
        expect(calls.image).toHaveBeenNthCalledWith(1,expect.objectContaining({src:optimized,unoptimized:false,width:56,height:56,alt:''}));
        expect(calls.image).toHaveBeenNthCalledWith(2,expect.objectContaining({src:direct,unoptimized:true,width:56,height:56,alt:''}));
        expect(container.querySelectorAll('img[src="/brand/college-placeholder.svg"]')).toHaveLength(2);
        expect(container.querySelector('img[src*="unapproved"]')).toBeNull();
    });
});
