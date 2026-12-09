'use client';
import dynamic from 'next/dynamic';
const Experience = dynamic(()=>import('./Experience'),{ssr:false,loading:()=> <div className="grid h-screen place-items-center">Le village de Noël se prépare…</div>});
export default function Page(){return <Experience/>}
