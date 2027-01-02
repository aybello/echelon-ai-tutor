import { courseEmail, courseEmailTagline } from './courseEmail';
import { SITE_ORIGINS } from '../shared/sitePolicy';
import { describe, it, vi, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const state = vi.hoisted(() => ({ messages: [] as any[] }));
vi.mock('nodemailer', () => ({ default: {
  createTransport: vi.fn(() => ({ sendMail: vi.fn(async (mail: any) => { state.messages.push(mail); return { accepted: [typeof mail.to === 'string' ? mail.to : mail.to.address], messageId: '<synthetic@example.invalid>' }; }) })),
  createTestAccount: vi.fn(() => { throw new Error('Network prohibited'); }),
  getTestMessageUrl: vi.fn(() => undefined),
} }));
vi.mock('./_core/env', () => ({ ENV: { smtpHost: 'smtp.example.invalid', smtpPort: '587', smtpUser: 'sender@example.invalid', smtpPass: 'SYNTHETIC_NOT_A_PASSWORD', isProduction: true } }));

import * as email from './email';
import { sendAbandonedCheckoutEmail } from './abandonedCheckoutEmail';
import { sendAbandonedTeamOrderEmail } from './abandonedTeamOrderEmail';
import { sendPreviewStudyPlanEmail } from './previewStudyPlanEmail';
import { sendLeadFollowUpEmail } from './leadFollowUpEmail';
import { getAllCourses } from '../shared/courseRegistry';
import { tradeForCourse } from '../shared/trades';
import nodemailer from 'nodemailer';

const root = process.env.EMAIL_CAPTURE_DIRECTORY;
const inbox='learner@example.invalid';
const site='https://echeloninstitute.ca';
const expiry=new Date('2027-06-15T12:30:00Z');
const unsubscribe=site+'/api/unsubscribe-lead?token=SYNTHETIC_ONLY&source=style';

// Extract only pure renderer/private SMTP wrapper declarations. No DB module,
// router, job, credentials or real sender are executed by this harness.
async function privateFunction(file: string, name: string, dependencies: Record<string, any>) {
  const source=fs.readFileSync(path.resolve(file),'utf8');
  const ast=ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const node=ast.statements.find((n): n is ts.FunctionDeclaration => ts.isFunctionDeclaration(n) && n.name?.text===name);
  if (!node) throw new Error('Missing private function: '+name);
  const js=ts.transpileModule(node.getText(ast), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  return new Function(...Object.keys(dependencies),js+'\nreturn '+name+';')(...Object.values(dependencies));
}

describe('approved app email design: actual source senders with mocked SMTP', () => {
  it('captures all senders and branch variants without sending mail', async () => {
    const cases: Record<string,any[]>={};
    async function run(key:string, fn:()=>Promise<any>) {
      state.messages.length=0; await fn();
      expect(state.messages.length).toBeGreaterThan(0);
      cases[key]=structuredClone(state.messages);
    }
    for (const c of getAllCourses().filter(c=>c.isActive)) {
      await run('purchase/'+c.courseKey,()=>email.sendPurchaseConfirmationEmail({email:inbox,productName:c.displayName,productKey:c.productKey || c.courseKey,amountCAD:24900,paymentCurrency:'cad',quizPath:c.quizPath,mockPath:c.mockExamPath,accessExpiresAt:expiry}));
    }
    for (const term of [null,'not-a-date',expiry]) for (const currency of ['cad','usd'] as const) {
      await run('purchase/historic/'+String(term)+'/'+currency,()=>email.sendPurchaseConfirmationEmail({email:inbox,productName:'Historic Exam Pass',productKey:'unknown-historic',amountCAD:12550,paymentCurrency:currency,quizPath:'/class1-water',mockPath:'/class1-water-mock',accessExpiresAt:term}));
    }
    const sub={email:inbox,tierLabel:'Class 2 All-Access',provinceLabel:'Ontario',currentPeriodEnd:expiry,quizPath:'/class2-water'};
    await run('subscription/activation',()=>email.sendSubscriptionConfirmationEmail(sub));
    await run('subscription/renewal',()=>email.sendSubscriptionRenewalEmail(sub));
    await run('contact',()=>email.sendContactEmail({name:'Synthetic Founder',email:inbox,subject:'Synthetic message only',message:'Line one.\nLine two. This is a synthetic test, not a customer message.'}));
    await run('magic-link',()=>email.sendMagicLinkEmail({email:inbox,magicLinkUrl:site+'/api/auth/magic?token=SYNTHETIC_ONLY&next=account',expiresInMinutes:15}));
    await run('re-engagement',()=>email.sendReEngagementEmail({email:inbox,customerName:'Synthetic Learner',products:'Class 2 Water Treatment',loginUrl:site+'/login'}));
    await run('welcome',()=>email.sendWelcomeOnboardingEmail({email:inbox,customerName:'Synthetic Learner',productName:'Class 2 Water Treatment',productKey:'class2-water',quizPath:'/class2-water',mockPath:'/class2-water-mock',messageId:'<stable-synthetic@example.invalid>'}));
    for (const courseName of [undefined,'Class 4 Water Treatment']) for (const unsub of [undefined,unsubscribe]) {
      await run('team-enrollment/'+String(courseName)+'/'+String(!!unsub),()=>email.sendTeamEnrollmentEmail({email:inbox,orgName:'Synthetic Utility',managerEmail:'manager@example.invalid',loginUrl:site+'/login',courseName,unsubscribeUrl:unsub}));
    }
    for (const termMonths of [3,6,12]) {
      await run('course-pass/'+termMonths,()=>email.sendCoursePassInvitationEmail({email:inbox,orgName:'Synthetic Utility',courseName:'Class 4 Water Treatment',termMonths,claimUrl:site+'/team-pass/claim?token=SYNTHETIC_ONLY&source=email',activationDeadline:expiry}));
    }
    for (const days of [undefined,null,1,7,14,30]) for (const unsub of [undefined,unsubscribe]) {
      await run('operator-reminder/'+String(days)+'/'+String(!!unsub),()=>email.sendOperatorStudyReminderEmail({email:inbox,orgName:'Synthetic Utility',managerEmail:'manager@example.invalid',loginUrl:site+'/login',courseName:'Class 4 Water Treatment',daysUntilExam:days,unsubscribeUrl:unsub}));
    }
    await run('otp',()=>email.sendOtpEmail({email:inbox,code:'123456',expiresInMinutes:10}));
    for (const seats of [1,10]) {
      await run('manager/'+seats,()=>email.sendManagerOnboardingEmail({managerEmail:'manager@example.invalid',orgName:'Synthetic Utility',seats,tierLabel:'Team Annual',dashboardUrl:site+'/team-dashboard'}));
    }
    for (const billingReason of ['subscription_create','subscription_cycle','manual']) for (const links of [0,1,2,3]) {
      await run('org-payment/'+billingReason+'/'+links,()=>email.sendOrgPaymentConfirmationEmail({managerEmail:'manager@example.invalid',orgName:'Synthetic Utility',seats:10,tierLabel:'Team Annual',amountFormatted:'CA$2,490.00',periodEnd:expiry,billingReason,hostedInvoiceUrl:links&1?'https://invoice.stripe.com/i/SYNTHETIC_ONLY?x=1&y=2':null,invoicePdfUrl:links&2?'https://pay.stripe.com/invoice/SYNTHETIC_ONLY.pdf':null}));
    }
    for (const thresholdDays of [0,7,30,60,90]) for (const isOperator of [true,false]) for (const withCourse of [true,false]) {
      await run('certificate/'+thresholdDays+'/'+String(isOperator)+'/'+String(withCourse),()=>email.sendCertificateExpiryEmail({email:inbox,orgName:'Synthetic Utility',operatorName:'Synthetic Operator',certificateLabel:'Class 2 Water Treatment',certificateNumber:'SYNTHETIC-123',expiresAt:expiry,thresholdDays,isOperator,courseUrl:withCourse?site+'/class2-water':undefined,dashboardUrl:site+'/team-dashboard'}));
    }
    await run('abandoned-checkout',()=>sendAbandonedCheckoutEmail({email:inbox,productName:'Class 2 Water Treatment Exam Pass',priceLabel:'CA$249',checkoutUrl:'https://checkout.stripe.com/c/pay/SYNTHETIC_ONLY?x=1&y=2',unsubscribeUrl:unsubscribe}));
    for (const courseNames of [[],['Class 2 Water Treatment'],['Class 2 Water Treatment','Class 3 Wastewater Collection','OIT']]) {
      await run('abandoned-team/'+courseNames.length,()=>sendAbandonedTeamOrderEmail({managerEmail:'manager@example.invalid',organizationName:'Synthetic Utility',totalLicences:courseNames.length===1?1:10,subtotalCents:249000,courseNames}));
    }
    for (const stage of ['in_preview','preview_complete'] as const) for (const score of [60,100]) for (const course of [true,false]) {
      await run('study-plan/'+stage+'/'+score+'/'+String(course),()=>sendPreviewStudyPlanEmail({email:inbox,courseLabel:'Class 3 Wastewater Collection',score,correct:score===60?6:10,total:10,weakTopics:score===60?['Hydraulics','Safety']:[],courseUrl:course?site+'/class3-wastewater-coll':undefined,offerUrl:site+'/pricing?course=class3-wastewater-coll&source=email',priceLabel:'CA$249',stage}));
    }
    for (const stage of [1,2] as const) for (const course of [true,false]) {
      await run('lead/'+stage+'/'+String(course),()=>sendLeadFollowUpEmail({email:inbox,stage,courseLabel:'Class 3 Wastewater Collection',courseUrl:course?site+'/class3-wastewater-coll':undefined,offerUrl:site+'/pricing?course=class3-wastewater-coll&source=email',priceLabel:'CA$249',unsubscribeUrl:unsubscribe}));
    }
    const designPath=path.resolve('server/emailDesign.ts');
    const design=fs.existsSync(designPath)?new Function('exports',ts.transpileModule(fs.readFileSync(designPath,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText+';return exports;')({}):{};
    const dependencies={...design,nodemailer,tradeForCourse,courseEmail,courseEmailTagline,SITE_ORIGINS,ENV:{smtpHost:'smtp.example.invalid',smtpPort:'587',smtpUser:'sender@example.invalid',smtpPass:'SYNTHETIC_NOT_A_PASSWORD'},createTransporter:(nodemailer as any).createTransport};
    const dashboard=await privateFunction('server/routers/dashboardAuthRouter.ts','sendOtpEmail',dependencies);
    await run('dashboard-otp',()=>dashboard(inbox,'123456'));
    const exam=await privateFunction('server/jobs/examReminders.ts','getReminderHtml',dependencies);
    for (const days of [0,1,7,14,30]) cases['exam/'+days]=[{html:exam(inbox,'Class 2 Water Treatment Pass','class2-water',days,expiry.toISOString())}];
    const trigger=await privateFunction('server/jobs/triggerEngine.ts','wrapEmailHtml',{...dependencies,escapeStudyEmail:(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))});
    cases['trigger']=[{html:trigger('Synthetic Learner, practise Hydraulics today.\n\nRead the worked explanation.\n\nThe Echelon Institute Team','Your synthetic study reminder')}];
    const longOrg='Synthetic Utility '+ 'NorthWestWaterTrainingCentre'.repeat(8);
    const longCourse='Class 4 Water Treatment '+ 'DetailedSpecialistTraining'.repeat(8);
    const longEmail='synthetic.'+'a'.repeat(48)+'@'+'b'.repeat(48)+'.example.invalid';
    await run('long/course-pass',()=>email.sendCoursePassInvitationEmail({email:longEmail,orgName:longOrg,courseName:longCourse,termMonths:12,claimUrl:site+'/team-pass/claim?token='+ 'SYNTHETIC_ONLY'.repeat(16)+'&source=email',activationDeadline:expiry}));
    await run('long/manager',()=>email.sendManagerOnboardingEmail({managerEmail:longEmail,orgName:longOrg,seats:10,tierLabel:'Team Annual',dashboardUrl:site+'/team-dashboard'}));
    await run('long/team-recovery',()=>sendAbandonedTeamOrderEmail({managerEmail:longEmail,organizationName:longOrg,totalLicences:10,subtotalCents:249000,courseNames:[longCourse]}));
    for (const [key,messages] of Object.entries(cases)) for (const mail of messages) {
      expect(mail.html,key).toContain('https://echeloninstitute.ca/manus-storage/public/echelon-logo_fc908199.png');
      expect(mail.html,key).toMatch(/width=["']40["']/);
      expect(mail.html,key).toMatch(/height=["']38["']/);
      expect(mail.html,key).toContain('max-width:600px');
      expect(mail.html,key).toContain('background-color:#0F172A;color:#FFFFFF');
      expect(mail.html,key).toContain('font-size:27px;line-height:35px');
      expect(mail.html,key).toContain('font-size:14px;line-height:24px');
      expect(mail.html,key).not.toMatch(/<script|linear-gradient|javascript:/i);
      expect(mail.html,key).toMatch(/<h1[ >]/);
      const anchors=mail.html.match(/<a\b[^>]*>/g)||[];
      expect(anchors.join(' '),key).not.toMatch(/#94A3B8|#CBD5E1/i);
      for (const a of anchors) if (a.includes('min-height:50px')) {
        expect(a,key).toContain('href=');
        expect(a,key).toContain('background-color:#0F172A;color:#FFFFFF');
        expect(a,key).toContain('font-size:16px;line-height:24px');
      }
      if (/^(manager|team-enrollment|course-pass|abandoned-team|long\/|org-payment)/.test(key)) {
        expect(anchors.join(' '),key).not.toMatch(/\/pricing|\/checkout\?/);
      }
    }
    expect(cases['welcome'][0].messageId).toBe('<stable-synthetic@example.invalid>');
    expect(cases['operator-reminder/7/true'][0].headers).toEqual({
      'List-Unsubscribe': `<${unsubscribe}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });
    expect(cases['otp'][0].html.replace(/<[^>]*>/g,'').replace(/\s/g,'')).toContain('123456');
    expect(cases['dashboard-otp'][0].html).toContain('123456');
    expect(cases['org-payment/subscription_cycle/3'][0].html).toContain('CA$2,490.00');
    expect(cases['org-payment/subscription_cycle/3'][0].html).toContain('SYNTHETIC_ONLY.pdf');
    expect(cases['course-pass/12'][0].html).toContain('12-month');
    expect(cases['long/course-pass'][0].html).toContain(longCourse);
    expect(cases['long/course-pass'][0].html).toContain('SYNTHETIC_ONLY'.repeat(16));
    if (root && process.env.EMAIL_CAPTURE_PHASE) fs.writeFileSync(path.join(root,process.env.EMAIL_CAPTURE_PHASE+'-messages.json'),JSON.stringify(cases,null,2)+'\n');
    console.log('CAPTURED_CASES',Object.keys(cases).length,'MAIL_BODIES',Object.values(cases).flat().length);
  });
});
