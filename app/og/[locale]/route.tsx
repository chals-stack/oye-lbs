import {ImageResponse} from 'next/og';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {messages, type Locale} from '../../i18n/catalog';

export const runtime = 'nodejs';

export async function GET(_request: Request, context: {params: Promise<{locale: string}>}) {
  const {locale: raw} = await context.params;
  const locale: Locale = raw === 'en' ? 'en' : 'fr';
  const copy = messages[locale];
  const [logo, font] = await Promise.all([
    readFile(join(process.cwd(), 'public/brand/oye-logo.png')),
    readFile(join(process.cwd(), 'app/fonts/DejaVuSans-Bold.ttf')),
  ]);
  return new ImageResponse(
    <div style={{
      width: '100%', height: '100%', display: 'flex', alignItems: 'center', gap: 48,
      padding: '54px 64px', background: '#f6efe4', color: '#1b2a30', fontFamily: 'DejaVu',
    }}>
      {/* Satori renders this tree; it only understands <img>, not next/image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/png;base64,${logo.toString('base64')}`} width={460} height={460} alt="" style={{borderRadius: 48}}/>
      <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 560}}>
        <div style={{fontSize: 28, letterSpacing: 4, color: '#9a3b34'}}>OYE</div>
        <div style={{fontSize: 68, lineHeight: 1.05, marginTop: 12}}>{copy.meta.home.title}</div>
        <div style={{fontSize: 28, marginTop: 22, color: '#3d555c'}}>{copy.meta.ogKicker}</div>
        <div style={{fontSize: 26, marginTop: 18, color: '#24545c'}}>{copy.meta.ogLine}</div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{name: 'DejaVu', data: font, weight: 700, style: 'normal'}],
    },
  );
}
