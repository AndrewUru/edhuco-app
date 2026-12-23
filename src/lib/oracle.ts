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
  // Sin recorte: la carta elegida en una esquina puede salir de la tirada al levantarse.
  renderer.domElement.style.overflow='visible';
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
    const piece=pieces[i], card=order[i];
    const face=piece.element.querySelector('img')!;
    new Image().src=card.art;
    const reveal=()=>{
      face.src='/reverso.svg';piece.element.classList.remove('turned');
      piece.rotation.set(0,0,0);piece.scale.setScalar(1);
      locked=false;layout();openCard(card);
    };
    if(reduced){reveal();return;}
    // La carta se levanta, gira, muestra al animal y viene hacia ti.
    flip=gsap.timeline({onUpdate:render,onComplete:reveal})
      .to(piece.position,{z:camera.position.z*.16,duration:.28,ease:'power2.out'})
      .to(piece.rotation,{x:0,z:0,y:Math.PI/2,duration:.3,ease:'power2.in'},.08)
      .call(()=>{face.src=card.art;piece.element.classList.add('turned');piece.rotation.y=-Math.PI/2})
      .to(piece.rotation,{y:0,duration:.38,ease:'back.out(1.6)'})
      .to(piece.position,{x:0,y:-scene.position.y,z:camera.position.z*.5,duration:.62,ease:'power3.inOut'},'+=.18')
      .to(piece.scale,{x:1.5,y:1.5,z:1.5,duration:.62,ease:'power3.inOut'},'<');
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
  // ── Efectos de la carta abierta ─────────────────────────
  const sheet=dialog.querySelector<HTMLElement>('.sheet')!;
  const giant=dialog.querySelector<HTMLElement>('.giant')!;
  const flare=dialog.querySelector<HTMLElement>('.flare')!;
  const motes=dialog.querySelector<HTMLElement>('.motes')!;
  const frame=dialog.querySelector<HTMLElement>('.frame')!;
  const words=Array.from(dialog.querySelectorAll<HTMLElement>('.words > *'));
  let shown='';
  let entrance:gsap.core.Timeline|undefined, leaving:gsap.core.Timeline|undefined, closing=false, closeTimer=0;
  const tints=new Map<string,string>();
  // Toma la luz dominante de la ilustración para teñir el halo y el borde.
  function tint(src:string){
    const apply=(c:string)=>{if(shown===src)dialog.style.setProperty('--glow',c)};
    const known=tints.get(src);
    if(known){apply(known);return;}
    dialog.style.removeProperty('--glow');
    const img=new Image();img.src=src;
    img.decode().then(()=>{
      const cv=document.createElement('canvas');cv.width=cv.height=12;
      const g=cv.getContext('2d',{willReadFrequently:true});
      if(!g)return;
      g.drawImage(img,0,0,12,12);
      const d=g.getImageData(0,0,12,12).data;
      let r=0,gr=0,b=0,w=0;
      for(let i=0;i<d.length;i+=4){
        const mx=Math.max(d[i],d[i+1],d[i+2]),k=(mx-Math.min(d[i],d[i+1],d[i+2])+8)*mx;
        r+=d[i]*k;gr+=d[i+1]*k;b+=d[i+2]*k;w+=k;
      }
      if(!w)return;
      const f=235/Math.max(r,gr,b); // media ponderada llevada a un brillo fijo
      const c=`rgb(${Math.round(r*f)},${Math.round(gr*f)},${Math.round(b*f)})`;
      tints.set(src,c);apply(c);
    }).catch(()=>{});
  }
  function spark(){
    gsap.killTweensOf(motes.children);
    motes.replaceChildren();
    const reach=Math.min(innerWidth,innerHeight)*.6;
    for(let i=0;i<34;i++){
      const m=document.createElement('i');motes.append(m);
      const a=Math.random()*Math.PI*2,r=reach*(.25+Math.random()*.75);
      gsap.fromTo(m,{x:0,y:0,scale:.4+Math.random()*1.1,opacity:1},
        {x:Math.cos(a)*r,y:Math.sin(a)*r-Math.random()*90,opacity:0,duration:1.3+Math.random()*1.7,ease:'power2.out',delay:Math.random()*.25});
    }
  }
  function intro(){
    entrance?.kill();leaving?.kill();clearTimeout(closeTimer);closing=false;
    if(reduced){gsap.set([sheet,giant,frame,flare,...words],{clearProps:'all'});return;}
    spark();
    frame.classList.remove('shine');void frame.offsetWidth;frame.classList.add('shine');
    const photo=el('portrait');
    entrance=gsap.timeline()
      .fromTo(giant,{opacity:0,scale:1.9},{opacity:1,scale:1,duration:1.9,ease:'expo.out'},0)
      .fromTo(flare,{opacity:.95,scale:.15},{opacity:0,scale:2.6,duration:1.4,ease:'power2.out'},0)
      .fromTo(sheet,{opacity:0},{opacity:1,duration:.7,ease:'power1.out'},.1)
      .fromTo(frame,{scale:1.08},{scale:1,duration:1.6,ease:'expo.out',clearProps:'scale'},.1)
      .fromTo(photo,{clipPath:'circle(0% at 50% 45%)',filter:'brightness(2.6) blur(14px)'},{clipPath:'circle(75% at 50% 45%)',filter:'brightness(1) blur(0px)',duration:1.25,ease:'power2.inOut',clearProps:'clipPath,filter'},.3)
      .fromTo(words,{opacity:0,y:14},{opacity:1,y:0,stagger:.045,duration:.5,ease:'power2.out',clearProps:'transform'},.55);
  }
  function dismiss(){
    if(closing||!dialog.open)return;
    if(reduced){dialog.close();return;}
    closing=true;entrance?.kill();
    const finish=()=>{if(closing)dialog.close()};
    // El temporizador garantiza el cierre aunque la animación se retrase.
    closeTimer=window.setTimeout(finish,650);
    leaving=gsap.timeline({onComplete:finish})
      .to(sheet,{opacity:0,duration:.28,ease:'power2.in'})
      .to(giant,{opacity:0,scale:1.12,duration:.42,ease:'power2.in'},0);
  }
  // Inclinación holográfica del retrato y paralaje del primer plano gigante.
  const mouse=(e:PointerEvent)=>!reduced&&e.pointerType==='mouse';
  frame.onpointermove=e=>{
    if(!mouse(e))return;
    const r=frame.getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;
    frame.style.setProperty('--mx',px*100+'%');frame.style.setProperty('--my',py*100+'%');
    gsap.to(frame,{rotationY:(px-.5)*6,rotationX:(.5-py)*6,transformPerspective:900,duration:.45,overwrite:'auto'});
  };
  frame.onpointerleave=()=>gsap.to(frame,{rotationX:0,rotationY:0,duration:.7,ease:'power2.out',overwrite:'auto'});
  dialog.onpointermove=e=>{
    if(!mouse(e)||closing)return;
    gsap.to(giant,{x:(.5-e.clientX/innerWidth)*36,y:(.5-e.clientY/innerHeight)*26,duration:1.4,ease:'power2.out',overwrite:'auto'});
  };
  // Alterna entre la fotografía real (por defecto) y la ilustración; el fondo gigante la acompaña.
  const views=Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-view]'));
  // El marco toma la proporción real de la imagen para que el desvanecido siga sus bordes.
  el<HTMLImageElement>('portrait').addEventListener('load',e=>{
    const i=e.currentTarget as HTMLImageElement;
    if(i.naturalWidth&&i.naturalHeight)frame.style.setProperty('--ratio',String(i.naturalWidth/i.naturalHeight));
  });
  function showView(v:'art'|'photo',animate=true){
    const photo=el<HTMLImageElement>('portrait'),big=el<HTMLImageElement>('giant');
    const swap=()=>{
      shown=v==='art'?selected.art:selected.photo;
      photo.src=big.src=shown;
      photo.alt=(v==='art'?'Ilustración de ':'Fotografía real de ')+selected.name.toLowerCase();
      frame.classList.toggle('real',v==='photo');
      tint(shown);
    };
    views.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===v)));
    if(!animate||reduced){swap();return;}
    gsap.timeline()
      .to([photo,big],{opacity:0,duration:.2,ease:'power1.in',overwrite:'auto'})
      .call(swap)
      .to([photo,big],{opacity:1,duration:.45,ease:'power1.out'});
  }
  views.forEach(b=>b.onclick=()=>{if(b.getAttribute('aria-pressed')!=='true')showView(b.dataset.view as 'art'|'photo')});
  dialog.onclick=e=>{if(e.target===dialog||(e.target as Element).closest('.aura'))dismiss()};
  dialog.oncancel=e=>{if(!reduced){e.preventDefault();dismiss()}};
  function openCard(c:typeof selected){
    selected=c;stop();
    el('notice').textContent='';
    el('number').textContent='Carta '+two(c.id)+' / 53';
    el('animal-title').textContent=c.name;
    for(const k of ['quality','message','meaning','light','shadow','question','practice'] as const)el(k).textContent=c[k];
    el('sides').textContent='Laterales · '+c.sides;
    gsap.killTweensOf([el('portrait'),el('giant')]);gsap.set([el('portrait'),el('giant')],{opacity:1});
    showView('photo',false);
    new Image().src=c.art;
    const source=el<HTMLAnchorElement>('origin'),lic=el<HTMLAnchorElement>('licence');
    source.href=c.source;source.textContent=c.author+' · Commons';
    lic.href=c.license==='PD'?c.source:'https://creativecommons.org/licenses/'+c.license+'/';
    lic.textContent=c.license==='PD'?'Dominio público':'CC '+c.license.replace('/',' ').toUpperCase();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    intro();
    if(audio.running)listen();
  }
  dialog.querySelector<HTMLButtonElement>('.close')!.onclick=dismiss;
  dialog.onclose=()=>{
    stop();entrance?.kill();leaving?.kill();clearTimeout(closeTimer);closing=false;
    gsap.killTweensOf(motes.children);motes.replaceChildren();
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
    entrance?.kill();leaving?.kill();clearTimeout(closeTimer);
    gsap.ticker.remove(wave);gsap.killTweensOf([renderer.domElement,sheet,giant,flare,frame,...words,...motes.children]);
    window.removeEventListener('hashchange',fromHash);
    scene.clear();
  },{once:true});
}
