import { describe, expect, it } from 'vitest';
import { prepareArticleDisplay } from '@/lib/html/sanitize';
describe('sanitized article heading navigation',()=>{
    it('uses actual headings, preserves safe editorial deep links/labels and derives missing ones',()=>{
        const display=prepareArticleDisplay('<h2 id="overview">Overview</h2><p>Body</p><h3>Fees &amp; <em>Aid</em></h3><h4 id="docs">Documents</h4>',[
            {id:'obsolete',label:'Removed section',level:2},{id:'overview',label:'Editorial overview',level:4},
        ]);
        expect(display.headings).toEqual([{id:'overview',label:'Editorial overview',level:2},{id:'article-heading-2',label:'Fees & Aid',level:3},{id:'docs',label:'Documents',level:4}]);
        expect(display.html).toContain('<h2 id="overview" tabindex="-1">Overview</h2>');
        expect(display.html).toContain('<h3 id="article-heading-2" tabindex="-1">Fees &amp; <em>Aid</em></h3>');
    });
    it('deduplicates collisions, reserves all existing IDs and rewrites actual inline fragment targets',()=>{
        const html='<p><a href="#main-content">Details</a><a href="#overview">Overview</a></p><h2 id="main-content">Details</h2><h2 id="overview">First</h2><h3 id="overview">Second</h3><h2 id="article-heading-1">Existing</h2><h2 id="article-faqs">FAQ heading</h2>';
        const display=prepareArticleDisplay(html);
        expect(new Set(display.ids).size).toBe(5);
        expect(display.ids).not.toContain('main-content');
        expect(display.ids).not.toContain('article-faqs');
        expect(display.ids).toContain('article-heading-1');
        expect(display.ids.filter(id=>id==='overview')).toHaveLength(1);
        expect(display.html).toContain('href="#'+display.ids[0]+'"');
        expect(display.html).toContain('href="#overview"');
        expect(display.html).not.toContain('id="main-content"');
        expect(prepareArticleDisplay(html)).toEqual(display);
    });
    it('keeps unsafe content stripped, safe images/links preserved and avoids blank TOC entries',()=>{
        const result=prepareArticleDisplay('<h2 id="location" onclick="alert(1)">Safe</h2><h2><br></h2><script>secret</script><iframe src="https://evil.test"></iframe><a href="javascript:alert(1)">Unsafe</a><img src="/brand/asset.webp" alt="Diagram"><a href="https://issuer.example">Issuer</a>');
        expect(result.headings).toHaveLength(1);
        expect(result.html).not.toMatch(/id="location"|onclick|javascript:|secret|iframe/);
        expect(result.html).toContain('src="/brand/asset.webp"');
        expect(result.html).toContain('href="https://issuer.example"');
        expect(prepareArticleDisplay('<p><br></p>').html).toBeUndefined();
    });
    it('keeps opening/document order and actual target IDs even for malformed nested headings',()=>{
        const result=prepareArticleDisplay('<h2 id="outer">First &amp; <strong>important</strong><h3 id="inner">Second</h3>Tail</h2><h4 id="third">Third');
        expect(result.headings).toEqual([{id:'outer',label:'First & important',level:2},{id:'inner',label:'Second',level:3},{id:'third',label:'Third',level:4}]);
        expect(result.html).toContain('<h2 id="outer" tabindex="-1">First');
        expect(result.html).toContain('<h3 id="inner" tabindex="-1">Second');
    });
    it('reserves earlier page and answer IDs before allocating later FAQ anchors',()=>{
        const first=prepareArticleDisplay('<h2 id="terms">Terms</h2><h3>Steps</h3>');
        const second=prepareArticleDisplay('<h2 id="terms">More</h2><h3>Other</h3><a href="#terms">Jump</a>',undefined,first.ids);
        expect(first.ids.every(id=>!second.ids.includes(id))).toBe(true);
        expect(second.html).toContain('href="#'+second.ids[0]+'"');
    });
});
