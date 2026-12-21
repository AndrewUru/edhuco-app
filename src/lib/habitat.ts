// Short Web Audio landscapes. The sound motifs are interpretations, not recordings.
const habitats: Record<string,[string,number,number]> = {
  mar:['Océano',420,.19], bosque:['Bosque',1350,.38], prado:['Pradera',2450,.5],
  rio:['Río',1010,.6], noche:['Noche',3300,.23], tierra:['Tierra',720,.72],
  cumbre:['Cumbre',510,.28], sabana:['Sabana',830,.41], hogar:['Hogar',310,.8],
};
// Pitch contour and pulse count for each animal in deck order.
const voices = [
 [135,95,6],[185,103,2],[115,53,2],[380,190,1],[210,330,6],[155,100,2],[240,72,2],
 [510,300,8],[440,550,4],[840,1460,4],[102,54,3],[440,300,2],[280,590,1],[208,240,3],
 [570,385,3],[135,92,3],[520,260,3],[1800,1020,4],[123,68,2],[136,62,2],[700,380,4],
 [125,97,2],[950,670,3],[680,430,2],[220,330,3],[550,215,3],[92,57,3],[2500,3200,5],
 [1500,980,3],[2300,3540,7],[105,51,2],[409,242,2],[315,215,3],[350,155,2],[360,280,6],
 [155,109,3],[681,443,5],[210,155,1],[2200,1500,4],[148,265,5],[420,680,4],[680,855,5],
 [92,64,2],[170,270,5],[143,68,2],[315,512,3],[440,310,4],[2500,1450,2],[1750,2450,2],
 [400,485,6],[1230,2350,5],[780,430,4],[340,120,2]
];
export const landscapeName=(key:string)=>habitats[key][0];
export function playHabitat(ctx:AudioContext, habitat:string,id:number,done:()=>void) {
  const [,frequency,rate]=habitats[habitat];
  const now=ctx.currentTime;
  const gain=ctx.createGain();
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0,now);
  gain.gain.linearRampToValueAtTime(.32,now+.65);
  gain.gain.setValueAtTime(.32,now+6);
  gain.gain.linearRampToValueAtTime(0,now+8);
  const buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++) samples[i]=(Math.random()*2-1)*(.5+.28*Math.sin(i/ctx.sampleRate*rate*6.28));
  const wind=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
  wind.buffer=buffer; wind.loop=true;
  filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=1.2;
  wind.connect(filter).connect(gain);wind.start();wind.stop(now+8);
  const [start,end,n]=voices[id-1];
  for(let i=0;i<n;i++){
    const t=now+1+i*3.4/n, duration=2.3/n;
    const voice=ctx.createOscillator(), envelope=ctx.createGain();
    voice.type=start<200?'triangle':'sine';
    voice.frequency.setValueAtTime(start*(1+.04*i),t);
    voice.frequency.exponentialRampToValueAtTime(end,t+duration);
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(start>900?.055:.16,t+duration*.25);
    envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
    voice.connect(envelope).connect(gain);voice.start(t);voice.stop(t+duration);
  }
  wind.onended=()=>{gain.disconnect();done()};
  return ()=>{wind.onended=null;gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setTargetAtTime(0,ctx.currentTime,.015);wind.stop(ctx.currentTime+.08)};
}
