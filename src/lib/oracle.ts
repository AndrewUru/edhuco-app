import { PerspectiveCamera, Scene } from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { gsap } from 'gsap';
import deck from '../data/cards.json';
import { audio } from './audio';
import { landscapeName, playHabitat } from './habitat';

const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const two=(n:number)=>String(n).padStart(2,'0');
export function initOracle(){
  const root=document.querySelector<HTMLElement>('#oracle');
  if(!root)return;
  const el=<T extends HTMLElement=HTMLElement>(id:string)=>root.querySelector<T>('#'+id)!;
  const dialog=el<HTMLDialogElement>('reading');
  const spread=el('spread');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const buttons=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-card]'));
  const scene=new Scene(), camera=new PerspectiveCamera(38,1,1,5000);
  const renderer=new CSS3DRenderer();
  spread.append(renderer.domElement);
  const pieces:CSS3DObject[]=[];
  const order=deck.slice();
  let selected=deck[0], inDraw=false, locked=false, soundStop:(()=>void)|undefined;
  let breath:gsap.core.Timeline|undefined, flip:gsap.core.Timeline|undefined;
  let mixCount=0;
  const render=()=>renderer.render(scene,camera);
  function shuffle(){
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    el('shuffled').textContent='Baraja mezclada '+(++mixCount);
    if(!reduced)gsap.fromTo(renderer.domElement,{opacity:.2,scale:.94},{opacity:1,scale:1,duration:.55,overwrite:true});
  }
  function layout(){
    const w=spread.clientWidth,h=spread.clientHeight;
    if(!w||!h)return;
    const cols=w<550?6:w<800?9:11;
    const rows=Math.ceil(deck.length/cols);
    const cw=Math.min(w/cols,h/rows*.84),ch=Math.min(h/rows,cw*1.35);
    camera.aspect=w/h;
    camera.position.z=h/(2*Math.tan(camera.fov*Math.PI/360));
    camera.updateProjectionMatrix();
    renderer.setSize(w,h);
    pieces.forEach((card,i)=>{
      const row=Math.floor(i/cols),col=i%cols;
      const x=col-(Math.min(cols,deck.length-row*cols)-1)/2;
      card.position.set(x*cw,((rows-1)/2-row)*ch, -x*x*1.3);
      card.rotation.y=-x*.045;
      card.element.style.width=(cw*.93)+'px';
      card.element.style.height=(ch*.94)+'px';
    });
    render();
  }
  function wave(t:number){
    if(!inDraw||dialog.open||locked||document.hidden)return;
    pieces.forEach((p,i)=>{p.rotation.x=.055*Math.sin(t+i*.48);p.rotation.z=.035*Math.cos(t*.72+i);});
    scene.position.y=Math.sin(t*.85)*2.3;
    render();
  }
  function deal(){
    if(inDraw)return;
    inDraw=true;
    breath?.kill();
    root!.querySelector<HTMLElement>('.breathing')!.hidden=true;
    root!.querySelector('.draw')!.classList.add('dealing');
    root!.querySelector<HTMLElement>('.table')!.hidden=false;
    deck.forEach((_,i)=>{
      const b=document.createElement('button');
      b.type='button'; b.setAttribute('aria-label','Carta '+(i+1)+' de 53');
      b.innerHTML='<img src="/reverso.svg" alt="" draggable="false">';
      b.onclick=()=>choose(i);
      const card=new CSS3DObject(b);
      pieces.push(card);scene.add(card);
    });
    layout();shuffle();
    if(!reduced)gsap.ticker.add(wave);
    el('choice').focus({preventScroll:true});
    root!.querySelector('.draw')!.scrollIntoView({block:'start'});
  }
  function choose(i:number){
    if(locked||dialog.open)return;
    locked=true;
    const piece=pieces[i];
    const reveal=()=>{
      piece.rotation.y=0;locked=false;layout();openCard(order[i]);
    };
    if(reduced){reveal();return;}
    flip=gsap.timeline({onUpdate:render,onComplete:reveal})
      .to(piece.position,{z:camera.position.z*.16,duration:.28,ease:'power2.out'})
      .to(piece.rotation,{y:Math.PI/2,duration:.35,ease:'power2.in'},.08);
  }
  const resize=new ResizeObserver(()=>{if(!locked)layout()});
  resize.observe(spread);
  el('breathe').onclick=()=>{
    el<HTMLButtonElement>('breathe').disabled=true;
    const ring=root!.querySelector('.amulet')!;
    el('guide').textContent='Inhala suavemente, a tu ritmo…';
    breath=gsap.timeline({onComplete:deal})
      .to(ring,{scale:reduced?1:1.18,duration:4,ease:'sine.inOut'})
      .call(()=>{el('guide').textContent='Suelta el aire despacio…'})
      .to(ring,{scale:1,duration:5,ease:'sine.inOut'});
  };
  el('skip').onclick=deal;
  el('mix').onclick=()=>{if(!locked)shuffle()};
  el('random').onclick=()=>choose(Math.floor(Math.random()*order.length));
  const stop=()=>{
    soundStop?.();soundStop=undefined;
    el('listen').textContent='Escuchar · '+landscapeName(selected.habitat);
  };
  function listen(){
    if(soundStop){stop();return;}
    const ctx=audio.ensure();
    if(!ctx){el('notice').textContent='Audio no disponible en este navegador.';return;}
    soundStop=playHabitat(ctx,selected.habitat,selected.id,()=>{soundStop=undefined;stop()});
    el('listen').textContent='Detener paisaje sonoro';
  }
  const off=audio.onChange(()=>{if(!audio.running)stop()});
  el('listen').onclick=listen;
  function openCard(c:typeof selected){
    selected=c;stop();
    el('notice').textContent='';
    el('number').textContent='Carta '+two(c.id)+' / 53';
    el('animal-title').textContent=c.name;
    for(const k of ['quality','message','meaning','light','shadow','question','practice'] as const)el(k).textContent=c[k];
    el('sides').textContent='Laterales · '+c.sides;
    const photo=el<HTMLImageElement>('portrait');
    photo.alt=c.name;photo.src=c.photo;
    const source=el<HTMLAnchorElement>('origin'),lic=el<HTMLAnchorElement>('licence');
    source.href=c.source;source.textContent=c.author+' · Commons';
    lic.href=c.license==='PD'?c.source:'https://creativecommons.org/licenses/'+c.license+'/';
    lic.textContent=c.license==='PD'?'Dominio público':'CC '+c.license.replace('/',' ').toUpperCase();
    dialog.showModal();dialog.scrollTop=0;
    if(!reduced)gsap.fromTo(dialog,{rotationY:-65,transformPerspective:1200,opacity:.2},{rotationY:0,opacity:1,duration:.56,ease:'power3.out',overwrite:true});
    if(audio.running)listen();
  }
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dialog.close();
  dialog.onclose=()=>{
    stop();
    if(location.hash.startsWith('#carta-'))history.replaceState(history.state,'',location.pathname);
  };
  el('again').onclick=()=>{
    dialog.close();
    if(inDraw)shuffle();else deal();
    el('choice').focus({preventScroll:true});
    root!.querySelector('.draw')!.scrollIntoView();
  };
  const url=()=>location.origin+'/oraculo/#carta-'+selected.id;
  el('save').onclick=()=>{
    const c=selected;
    const text=['EDHUCO · '+two(c.id)+' / 53',c.name+' · '+c.quality,c.sides,c.message,c.meaning,'Luz · '+c.light,'Sombra · '+c.shadow,c.question,c.practice,url()].join('\n\n');
    const file=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=file;a.download='EDHUCO-'+two(c.id)+'.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(file),2000);
    el('notice').textContent='Descarga solicitada.';
  };
  if(!navigator.share)el('share').textContent='Copiar mensaje';
  el('share').onclick=async()=>{
    const text=selected.name+' · '+selected.quality+' — '+selected.message;
    try{
      if(navigator.share)await navigator.share({title:'Oráculo EDHUCO',text,url:url()});
      else {await navigator.clipboard.writeText(text+' '+url());el('notice').textContent='Mensaje y enlace copiados.'}
    }catch(error){if((error as Error).name!=='AbortError')el('notice').textContent=text+' '+url()}
  };
  buttons.forEach((b,i)=>b.onclick=()=>openCard(deck[i]));
  const search=el<HTMLInputElement>('find-card');
  search.oninput=()=>{
    const term=normalize(search.value.trim());
    let count=0;
    buttons.forEach((b,i)=>{
      const c=deck[i];
      b.hidden=!normalize([two(c.id),c.name,c.quality,c.sides].join(' ')).includes(term);
      if(!b.hidden)count++;
    });
    el('count').textContent=count===1?'1 carta':count+' cartas';
  };
  function fromHash(){
    const m=/^#carta-(\d{1,2})$/.exec(location.hash);
    if(m&&deck[+m[1]-1]&&!dialog.open)openCard(deck[+m[1]-1]);
  }
  fromHash();window.addEventListener('hashchange',fromHash);
  document.addEventListener('astro:before-swap',()=>{
    stop();off();resize.disconnect();breath?.kill();flip?.kill();
    gsap.ticker.remove(wave);gsap.killTweensOf([dialog,renderer.domElement]);
    window.removeEventListener('hashchange',fromHash);
    scene.clear();
  },{once:true});
}
