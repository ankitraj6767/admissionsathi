// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AiAssistantPanel } from '@/components/homepage/ai-assistant-panel';
import { WhatsappPanel } from '@/components/homepage/whatsapp-panel';
const mock=vi.hoisted(()=>({push:vi.fn(),handoff:vi.fn((q:string)=>'/ai-assistant?test='+encodeURIComponent(q))}));
vi.mock('next/navigation',()=>({useRouter:()=>({push:mock.push})}));
vi.mock('@/hooks/use-ai-chat',()=>({MIN_QUESTION_LENGTH:3,buildAssistantHref:mock.handoff}));
describe('homepage rail accessibility',()=>{
 it('keeps full configured suggestion text and routes through the existing handoff',()=>{
  const question='How do official historical admission cutoff records differ from future predictions?';
  render(<AiAssistantPanel title="Ask the assistant" description="Explore admission sources." placeholder="Type your question" suggestions={[question,'Compare colleges','Hidden third choice']}/>);
  expect(screen.getByRole('heading',{name:'Ask the assistant'})).toHaveClass('text-white');
  const input=screen.getByRole('textbox',{name:'Ask Admission Sathi AI'});const send=screen.getByRole('button',{name:'Ask the assistant'});
  expect(send).toHaveClass('h-11','w-11');expect(send).toBeDisabled();expect(input).toHaveClass('h-14');
  const suggestion=screen.getByRole('button',{name:question});expect(suggestion).toHaveClass('min-h-11');expect(screen.queryByText('Hidden third choice')).not.toBeInTheDocument();
  fireEvent.click(suggestion);expect(mock.handoff).toHaveBeenCalledWith(question);expect(mock.push).toHaveBeenCalledWith('/ai-assistant?test='+encodeURIComponent(question));
  fireEvent.change(input,{target:{value:'  Compare colleges  '}});fireEvent.click(send);expect(mock.handoff).toHaveBeenLastCalledWith('Compare colleges');
  fireEvent.keyDown(input,{key:'Enter'});expect(mock.handoff).toHaveBeenLastCalledWith('Compare colleges');
 });
 it('retains safe configured community link and text, no invented provider root',()=>{
  const {rerender}=render(<WhatsappPanel title="Join the community" description="Read official updates." ctaLabel="Join now" groupUrl="https://chat.whatsapp.com/ExampleInvite" showQr={false}/>);
  expect(screen.getByRole('heading',{name:'Join the community'})).toHaveClass('text-white');
  const link=screen.getByRole('link',{name:'Join now'});expect(link).toHaveClass('min-h-11');expect(link).toHaveAttribute('href','https://chat.whatsapp.com/ExampleInvite');expect(link).toHaveAttribute('rel','noopener noreferrer');
  rerender(<WhatsappPanel title="Join the community" ctaLabel="Join now" groupUrl="https://chat.whatsapp.com/" showQr={false}/>);expect(screen.queryByRole('link')).not.toBeInTheDocument();
 });
});
