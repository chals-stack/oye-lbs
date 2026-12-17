/** An instrumental Jingle Bells chorus synthesized locally with Web Audio. */
type Bed={setVolume:(amount:number)=>void;setDuck:(ducked:boolean)=>void;setMuted:(muted:boolean)=>void;stop:()=>void};
const BEAT=.43;
const NOTES:Record<string,number>={C5:523.25,D5:587.33,E5:659.25,F5:698.46,G5:783.99};
// [pitch, duration in beats]; rests leave space for the melody to breathe.
const SCORE:[keyof typeof NOTES|null,number][]=[
 ['E5',1],['E5',1],['E5',2],['E5',1],['E5',1],['E5',2],
 ['E5',1],['G5',1],['C5',1],['D5',1],['E5',4],
 ['F5',1],['F5',1],['F5',1],['F5',1],['F5',1],['E5',1],['E5',1],['E5',.5],['E5',.5],
 ['D5',1],['D5',1],['E5',1],['D5',2],['G5',2],
 [null,1],
];
const LOOP=SCORE.reduce((sum,[,beats])=>sum+beats,0)*BEAT;

export function startBed(ctx:AudioContext):Bed{
 const master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
 let volume=.7,ducked=false,muted=false,cursor=ctx.currentTime+.08;
 function level(){const target=muted?0:volume*(ducked?.17:.32);master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setTargetAtTime(target,ctx.currentTime,.12);}
 function note(when:number,frequency:number,length:number){
  const body=ctx.createOscillator(),shine=ctx.createOscillator(),tone=ctx.createGain(),sparkle=ctx.createGain();
  body.type='sine';shine.type='sine';body.frequency.value=frequency;shine.frequency.value=frequency*2;
  const end=when+Math.max(.12,Math.min(length*.9,.52));
  tone.gain.setValueAtTime(.0001,when);tone.gain.exponentialRampToValueAtTime(.10,when+.012);tone.gain.exponentialRampToValueAtTime(.0001,end);
  sparkle.gain.setValueAtTime(.0001,when);sparkle.gain.exponentialRampToValueAtTime(.018,when+.008);sparkle.gain.exponentialRampToValueAtTime(.0001,when+.16);
  body.connect(tone).connect(master);shine.connect(sparkle).connect(master);
  body.start(when);shine.start(when);body.stop(end+.02);shine.stop(when+.18);
 }
 function schedule(){const horizon=ctx.currentTime+1.25;while(cursor<horizon){let offset=0;for(const [pitch,beats] of SCORE){if(pitch)note(cursor+offset*BEAT,NOTES[pitch],beats*BEAT);offset+=beats;}cursor+=LOOP;}}
 schedule();level();const timer=window.setInterval(schedule,400);
 return {setVolume(amount){volume=Math.min(1,Math.max(0,amount));level();},setDuck(value){ducked=value;level();},setMuted(value){muted=value;level();},stop(){window.clearInterval(timer);master.gain.setTargetAtTime(0,ctx.currentTime,.05);}};
}
