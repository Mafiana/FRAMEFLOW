import {useEffect,useMemo,useRef,useState} from 'react'; import type {ReactNode} from 'react';
import Lenis from 'lenis'; import {gsap} from 'gsap';
import {AudioLines,Captions,Clapperboard,Download,ImagePlus,Mic,Music2,Pause,Play,Plus,Sparkles,Trash2,X,Heart,Youtube,Upload,UserPlus} from 'lucide-react';

type Keyframes={startScale:number,endScale:number,startX:number,endX:number,startY:number,endY:number,startRotation:number,endRotation:number}; type TransitionType='crossfade'|'wipe'|'zoom'|'flip'|'spin'|'blur'|'glitch'|'light-leak'|'page-flip'|'cube'; type Photo={id:string,file:File,url:string,duration:number,keyframes:Keyframes,transition:TransitionType,transitionDuration:number}; type AudioRole='narration'|'music'|'sfx'; type AudioClip={id:string,file:File,url:string,duration:number,start:number,trimStart:number,trimEnd:number,volume:number,waveform:number[],role:AudioRole}; type Aspect='portrait'|'landscape'|'square'; type Mode='word'|'phrase'|'sentence';
type Style='bold'|'classic'|'minimal'; type Motion='kenburns'|'pan'|'static'; type Grade='natural'|'cinematic'|'warm'|'cool'|'mono'; type TimedWord={word:string;start:number;end:number}; type SocialEffect='youtube'|'subscribe'|'like'|'follow'; type TextAnimation='fade'|'slide'|'pop'|'typewriter';

type StoredProject={id:string,name:string,updatedAt:number,payload:any};
const PROJECT_DB='frameflow-studio-projects',PROJECT_STORE='projects';
function openProjectDB():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(PROJECT_DB,1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(PROJECT_STORE))db.createObjectStore(PROJECT_STORE,{keyPath:'id'})};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('Could not open project storage'));
 });
}
async function putStoredProject(project:StoredProject){const db=await openProjectDB();await new Promise<void>((resolve,reject)=>{const tx=db.transaction(PROJECT_STORE,'readwrite');tx.objectStore(PROJECT_STORE).put(project);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});db.close()}
async function getStoredProjects():Promise<StoredProject[]>{const db=await openProjectDB();const result=await new Promise<StoredProject[]>((resolve,reject)=>{const tx=db.transaction(PROJECT_STORE,'readonly'),req=tx.objectStore(PROJECT_STORE).getAll();req.onsuccess=()=>resolve((req.result as StoredProject[]).sort((a,b)=>b.updatedAt-a.updatedAt));req.onerror=()=>reject(req.error)});db.close();return result}
async function getStoredProject(id:string):Promise<StoredProject|undefined>{const db=await openProjectDB();const result=await new Promise<StoredProject|undefined>((resolve,reject)=>{const req=db.transaction(PROJECT_STORE,'readonly').objectStore(PROJECT_STORE).get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});db.close();return result}
async function deleteStoredProject(id:string){const db=await openProjectDB();await new Promise<void>((resolve,reject)=>{const tx=db.transaction(PROJECT_STORE,'readwrite');tx.objectStore(PROJECT_STORE).delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close()}


const MOTION_PRESETS:Partial<Keyframes>[]=[
 {startScale:1,endScale:1.28,startX:0,endX:-4,startY:2,endY:-2,startRotation:0,endRotation:-1.5},
 {startScale:1.22,endScale:1,startX:3,endX:-3,startY:-2,endY:2,startRotation:1,endRotation:-1},
 {startScale:1.08,endScale:1.2,startX:10,endX:-10,startY:0,endY:0,startRotation:0,endRotation:0},
 {startScale:1.08,endScale:1.2,startX:-10,endX:10,startY:0,endY:0,startRotation:0,endRotation:0},
 {startScale:1.12,endScale:1.18,startX:0,endX:0,startY:6,endY:-6,startRotation:-2,endRotation:2},
 {startScale:1.05,endScale:1.25,startX:-6,endX:6,startY:4,endY:-4,startRotation:0,endRotation:1},
 {startScale:1.18,endScale:1.06,startX:5,endX:-5,startY:-3,endY:3,startRotation:1.5,endRotation:-1},
 {startScale:1.1,endScale:1.22,startX:-3,endX:8,startY:5,endY:-2,startRotation:0,endRotation:-1}
];
const CONNECT_TRANSITIONS:TransitionType[]=['crossfade','zoom','wipe','light-leak','blur','spin','page-flip','glitch','flip','cube'];
function cinematicKeyframes(index:number):Keyframes{
 const base=MOTION_PRESETS[index%MOTION_PRESETS.length];
 return {startScale:1,endScale:1.12,startX:0,endX:0,startY:0,endY:0,startRotation:0,endRotation:0,...base};
}
function connectingTransition(index:number):TransitionType{return CONNECT_TRANSITIONS[index%CONNECT_TRANSITIONS.length]}
function storyDurations(count:number,base:number):number[]{
 if(count<=0)return[];
 if(count===1)return[base+1];
 const weights=Array.from({length:count},(_,i)=>{
  const t=i/(count-1);
  // intro short, mid longer, ending slightly longer hold
  if(i===0)return 0.85;
  if(i===count-1)return 1.15;
  return 0.95+0.35*Math.sin(t*Math.PI);
 });
 const sum=weights.reduce((a,b)=>a+b,0);
 return weights.map(w=>Math.max(2.2,Math.round((w/sum)*base*count*10)/10));
}


export default function App(){
 const [photos,setPhotos]=useState<Photo[]>([]),[selectedClip,setSelectedClip]=useState<string>(''),[draggedClip,setDraggedClip]=useState<string>(''),[audio,setAudio]=useState<File|null>(null),[audioUrl,setAudioUrl]=useState(''),[audioClips,setAudioClips]=useState<AudioClip[]>([]);
 const [script,setScript]=useState("Believe it or not, there's a good reason! Sloths mainly eat leaves, which don't provide much energy. Their bodies have adapted to use energy very slowly.");
 const [aspect,setAspect]=useState<Aspect>('portrait'),[seconds,setSeconds]=useState(4),[mode,setMode]=useState<Mode>('word'),[style,setStyle]=useState<Style>('bold');
 const [motion,setMotion]=useState<Motion>('kenburns'),[grade,setGrade]=useState<Grade>('cinematic'),[resolution,setResolution]=useState<'1080'|'720'>('1080'),[fps,setFps]=useState<30|60>(30);
 const [fontSize,setFontSize]=useState(34),[textColor,setTextColor]=useState('#ffffff'),[highlight,setHighlight]=useState('#facc15'),[position,setPosition]=useState('bottom'),[captions,setCaptions]=useState(true),[transition,setTransition]=useState('crossfade');
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState('Upload images to begin.');
 const [watermarkText,setWatermarkText]=useState(''),[watermarkFile,setWatermarkFile]=useState<File|null>(null),[watermarkUrl,setWatermarkUrl]=useState(''),[watermarkPosition,setWatermarkPosition]=useState('bottom-right'),[watermarkOpacity,setWatermarkOpacity]=useState(75);
 const [socialEffects,setSocialEffects]=useState<SocialEffect[]>([]),[effectPosition,setEffectPosition]=useState('bottom-center');
 const [overlayText,setOverlayText]=useState(''),[overlayStart,setOverlayStart]=useState(0),[overlayDuration,setOverlayDuration]=useState(3),[overlayAnimation,setOverlayAnimation]=useState<TextAnimation>('fade'),[overlayPosition,setOverlayPosition]=useState('top'),[overlayColor,setOverlayColor]=useState('#ffffff'),[overlaySize,setOverlaySize]=useState(58);
 const [timedWords,setTimedWords]=useState<TimedWord[]>([]),[transcribing,setTranscribing]=useState(false);
 const [projectName,setProjectName]=useState('Untitled video'),[savedProjects,setSavedProjects]=useState<StoredProject[]>([]),[savingProject,setSavingProject]=useState(false),[loadingProject,setLoadingProject]=useState(false),[showProjects,setShowProjects]=useState(false),[activeProjectId,setActiveProjectId]=useState(''),[savePopup,setSavePopup]=useState<{open:boolean,name:string}|null>(null),[confirmDialog,setConfirmDialog]=useState<{title:string,message:string,onConfirm:()=>void}|null>(null),[voices,setVoices]=useState<SpeechSynthesisVoice[]>([]),[edgeVoices,setEdgeVoices]=useState<{id:string,name:string,locale:string,gender:string,style:string}[]>([]),[selectedVoice,setSelectedVoice]=useState('en-US-AriaNeural'),[voiceEngine,setVoiceEngine]=useState<'edge'|'browser'>('edge'),[voiceRate,setVoiceRate]=useState(1),[generatingVoice,setGeneratingVoice]=useState(false),[fitVideoToVoice,setFitVideoToVoice]=useState(true);
 const imageCache=useRef<Map<string,HTMLImageElement>>(new Map()),watermarkImage=useRef<HTMLImageElement|null>(null),canvas=useRef<HTMLCanvasElement>(null),imagesInput=useRef<HTMLInputElement>(null),audioInput=useRef<HTMLInputElement>(null),multiAudioInput=useRef<HTMLInputElement>(null),watermarkInput=useRef<HTMLInputElement>(null),raf=useRef(0),started=useRef(0),paused=useRef(0),previewAudio=useRef<AudioContext|null>(null),previewSources=useRef<AudioBufferSourceNode[]>([]);
 const words=useMemo(()=>script.trim().split(/\s+/).filter(Boolean),[script]),total=Math.max(1,photos.reduce((sum,p)=>sum+p.duration,0)),selectedPhoto=photos.find(p=>p.id===selectedClip)||photos[0];
 useEffect(()=>{getStoredProjects().then(setSavedProjects).catch(()=>setStatus('Project storage is unavailable in this browser.'))},[]);
 useEffect(()=>{
  const loadVoices=()=>{
   const list=window.speechSynthesis?.getVoices?.()||[];
   if(!list.length)return;
   // Prefer Microsoft voices (same family Clipchamp uses on Windows/Edge)
   const sorted=[...list].sort((a,b)=>{
    const score=(v:SpeechSynthesisVoice)=>((/microsoft/i.test(v.name)?3:0)+(/neural|natural|online/i.test(v.name)?2:0)+(/en[-_]?us/i.test(v.lang)?1:0)+(/aria|jenny|guy|sara|guy|emma|andrew|brian|ava|davis|tony|nancy/i.test(v.name)?2:0));
    return score(b)-score(a);
   });
   setVoices(sorted);
  };
  loadVoices();
  window.speechSynthesis?.addEventListener?.('voiceschanged',loadVoices);
  fetch('/api/tts/voices').then(r=>r.json()).then(d=>{if(Array.isArray(d.voices)&&d.voices.length)setEdgeVoices(d.voices)}).catch(()=>{});
  return()=>window.speechSynthesis?.removeEventListener?.('voiceschanged',loadVoices);
 },[]);
 useEffect(()=>{const l=new Lenis({lerp:.08});let id=0;const loop=(t:number)=>{l.raf(t);id=requestAnimationFrame(loop)};id=requestAnimationFrame(loop);return()=>{cancelAnimationFrame(id);l.destroy()}},[]);
 useEffect(()=>{gsap.fromTo('.hero-title',{y:18,opacity:0},{y:0,opacity:1,duration:.8,ease:'power3.out'})},[]);
 useEffect(()=>{photos.forEach(photo=>{if(imageCache.current.has(photo.url))return;const image=new Image();image.onload=()=>draw(time);image.src=photo.url;imageCache.current.set(photo.url,image)})},[photos]);
 useEffect(()=>{if(!watermarkUrl){watermarkImage.current=null;return}const image=new Image();image.onload=()=>draw(time);image.src=watermarkUrl;watermarkImage.current=image},[watermarkUrl]);
 useEffect(()=>{draw(time)},[photos,time,aspect,script,mode,style,fontSize,textColor,highlight,position,captions,transition,motion,grade,watermarkText,watermarkUrl,watermarkPosition,watermarkOpacity,socialEffects,effectPosition,timedWords,resolution,overlayText,overlayStart,overlayDuration,overlayAnimation,overlayPosition,overlayColor,overlaySize]);
 useEffect(()=>()=>{photos.forEach(p=>URL.revokeObjectURL(p.url));if(audioUrl)URL.revokeObjectURL(audioUrl);audioClips.forEach(a=>URL.revokeObjectURL(a.url));if(watermarkUrl)URL.revokeObjectURL(watermarkUrl);cancelAnimationFrame(raf.current)},[]);
 function addFiles(list:FileList|null){if(!list)return;const fs=Array.from(list).filter(f=>f.type.startsWith('image/'));setPhotos(p=>{const start=p.length;const added=fs.map((file,i)=>({id:Math.random().toString(36).slice(2),file,url:URL.createObjectURL(file),duration:seconds,transition:connectingTransition(start+i),transitionDuration:0.7+((start+i)%3)*0.15,keyframes:cinematicKeyframes(start+i)}));return[...p,...added]});setStatus(`${fs.length} image(s) added with cinematic motion and connecting transitions.`)}
 async function addAudioFiles(list:FileList|null){
  if(!list)return;
  const files=Array.from(list).filter(f=>f.type.startsWith('audio/'));
  for(const file of files){
   const url=URL.createObjectURL(file);
   try{
    const context=new AudioContext();
    const buffer=await context.decodeAudioData(await file.arrayBuffer());
    const channel=buffer.getChannelData(0),bars=72,step=Math.max(1,Math.floor(channel.length/bars)),waveform:number[]=[];
    for(let i=0;i<bars;i++){let peak=0;for(let j=i*step;j<Math.min(channel.length,(i+1)*step);j+=8)peak=Math.max(peak,Math.abs(channel[j]||0));waveform.push(peak)}
    const duration=buffer.duration;await context.close();
    const name=file.name.toLowerCase();
     const role:AudioRole=/(narrat|voice|vo\b|speech|dialog)/.test(name)?'narration':/(sfx|sound.?effect|whoosh|impact|click|beep)/.test(name)?'sfx':'music';
     const clip:AudioClip={id:Math.random().toString(36).slice(2),file,url,duration,start:0,trimStart:0,trimEnd:duration,volume:role==='music'?0.55:role==='sfx'?0.8:1,waveform,role};
    setAudioClips(items=>[...items,clip]);
    if(!audio){setAudio(file);setAudioUrl(url)}
   }catch{
    URL.revokeObjectURL(url);setStatus(`Could not decode ${file.name}. Try MP3, WAV or M4A.`);
   }
  }
  if(files.length)setStatus(`${files.length} audio clip(s) added. Arrange and trim them in the timeline.`);
 }
 function updateAudioClip(id:string,patch:Partial<AudioClip>){setAudioClips(items=>items.map(a=>a.id===id?{...a,...patch}:a))}
 function removeAudioClip(id:string){
  const name=audioClips.find(a=>a.id===id)?.file.name||'this audio track';
  askConfirm('Delete audio','Remove "'+name+'"?',()=>{
   setAudioClips(items=>{const next=items.filter(a=>a.id!==id);if(audioClips.find(a=>a.id===id)?.url===audioUrl){const primary=next[0];setAudio(primary?.file||null);setAudioUrl(primary?.url||'')}return next});
   const removed=audioClips.find(a=>a.id===id);if(removed)URL.revokeObjectURL(removed.url);
   setStatus('Audio track removed.');
  });
 }
 async function refreshSavedProjects(){try{setSavedProjects(await getStoredProjects())}catch{setStatus('Could not read saved projects from this browser.')}}
 async function saveProject(){
  setSavingProject(true);
  try{
   const id=activeProjectId||Math.random().toString(36).slice(2)+Date.now().toString(36);
   const payload={
    photos:photos.map(({id,file,duration,keyframes,transition,transitionDuration})=>({id,file,duration,keyframes,transition,transitionDuration})),
    audioClips:audioClips.map(({id,file,duration,start,trimStart,trimEnd,volume,waveform,role})=>({id,file,duration,start,trimStart,trimEnd,volume,waveform,role})),
    watermarkFile,settings:{script,aspect,seconds,mode,style,motion,grade,resolution,fps,fontSize,textColor,highlight,position,captions,transition,watermarkText,watermarkPosition,watermarkOpacity,socialEffects,effectPosition,overlayText,overlayStart,overlayDuration,overlayAnimation,overlayPosition,overlayColor,overlaySize,timedWords}
   };
   await putStoredProject({id,name:projectName.trim()||'Untitled video',updatedAt:Date.now(),payload});
   setActiveProjectId(id);await refreshSavedProjects();const savedName=projectName.trim()||'Untitled video';setStatus(`Project "${savedName}" saved in this browser.`);setSavePopup({open:true,name:savedName});
  }catch(error){setStatus(error instanceof Error?`Could not save project: ${error.message}`:'Could not save project. Check available browser storage.')}
  finally{setSavingProject(false)}
 }
 async function openSavedProject(id:string){
  setLoadingProject(true);
  try{
   const record=await getStoredProject(id);if(!record)throw new Error('Saved project was not found');
   photos.forEach(p=>URL.revokeObjectURL(p.url));audioClips.forEach(a=>URL.revokeObjectURL(a.url));if(watermarkUrl)URL.revokeObjectURL(watermarkUrl);
   imageCache.current.clear();watermarkImage.current=null;
   const restoredPhotos:Photo[]=record.payload.photos.map((p:any)=>({...p,url:URL.createObjectURL(p.file)}));
   const restoredAudio:AudioClip[]=record.payload.audioClips.map((a:any)=>({...a,role:a.role||'music',url:URL.createObjectURL(a.file)}));
   setPhotos(restoredPhotos);setSelectedClip(restoredPhotos[0]?.id||'');setAudioClips(restoredAudio);setAudio(restoredAudio[0]?.file||null);setAudioUrl(restoredAudio[0]?.url||'');
   const wm=record.payload.watermarkFile as File|null;setWatermarkFile(wm||null);setWatermarkUrl(wm?URL.createObjectURL(wm):'');
   const v=record.payload.settings;setScript(v.script);setAspect(v.aspect);setSeconds(v.seconds);setMode(v.mode);setStyle(v.style);setMotion(v.motion);setGrade(v.grade);setResolution(v.resolution);setFps(v.fps);setFontSize(v.fontSize);setTextColor(v.textColor);setHighlight(v.highlight);setPosition(v.position);setCaptions(v.captions);setTransition(v.transition);setWatermarkText(v.watermarkText);setWatermarkPosition(v.watermarkPosition);setWatermarkOpacity(v.watermarkOpacity);setSocialEffects(v.socialEffects);setEffectPosition(v.effectPosition);setOverlayText(v.overlayText);setOverlayStart(v.overlayStart);setOverlayDuration(v.overlayDuration);setOverlayAnimation(v.overlayAnimation);setOverlayPosition(v.overlayPosition);setOverlayColor(v.overlayColor);setOverlaySize(v.overlaySize);setTimedWords(v.timedWords||[]);
   setTime(0);setPlaying(false);stop();setProjectName(record.name);setActiveProjectId(record.id);setShowProjects(false);setStatus(`Opened "${record.name}". Your editing session has been restored.`);
  }catch(error){setStatus(error instanceof Error?error.message:'Could not open saved project.')}
  finally{setLoadingProject(false)}
 }
 async function removeSavedProject(id:string){
  const name=savedProjects.find(p=>p.id===id)?.name||'this project';
  askConfirm('Delete saved project','Permanently delete "'+name+'" from this browser?',()=>{void (async()=>{
   try{await deleteStoredProject(id);if(activeProjectId===id)setActiveProjectId('');await refreshSavedProjects();setStatus('Saved project deleted.')}
   catch{setStatus('Could not delete saved project.')}
  })()});
 }
 function draw(t:number){const c=canvas.current;if(!c)return;const ctx=c.getContext('2d');if(!ctx)return;const base=resolution==='1080'?1080:720;const size=aspect==='portrait'?[base,Math.round(base*16/9)]:aspect==='landscape'?[Math.round(base*16/9),base]:[base,base];if(c.width!==size[0]||c.height!==size[1]){c.width=size[0];c.height=size[1]}const [w,h]=size;ctx.fillStyle='#111521';ctx.fillRect(0,0,w,h);if(!photos.length){ctx.fillStyle='#858da1';ctx.font='28px Arial';ctx.textAlign='center';ctx.fillText('Your video preview appears here',w/2,h/2);return}
 let elapsed=0;let i=0;for(;i<photos.length-1&&t>=elapsed+photos[i].duration;i++)elapsed+=photos[i].duration;const clipDuration=photos[i].duration;const p=Math.max(0,Math.min(1,(t-elapsed)/clipDuration)),img=imageCache.current.get(photos[i].url);
 const filters:Record<Grade,string>={natural:'none',cinematic:'contrast(1.12) saturate(1.12) brightness(.96)',warm:'sepia(.16) saturate(1.22) contrast(1.04)',cool:'saturate(.9) hue-rotate(8deg) contrast(1.08)',mono:'grayscale(1) contrast(1.12)'};
 const paint=(im:HTMLImageElement|undefined,alpha=1,zoom=1,progress=p,photo=photos[i])=>{if(!im?.complete||!im.naturalWidth)return;const k=photo.keyframes,eased=progress*progress*(3-2*progress),lerp=(a:number,b:number)=>a+(b-a)*eased;const movement=motion==='static'?0:motion==='pan'?progress*.045:progress*.075;const z=(motion==='static'?zoom:zoom+progress*(motion==='pan'?.025:.065))*lerp(k.startScale,k.endScale);const s=Math.max(w/im.width,h/im.height)*z,iw=im.width*s,ih=im.height*s;const driftX=(motion==='static'?0:(progress-.5)*w*movement)+lerp(k.startX,k.endX)*w/100,driftY=(motion==='static'?0:(.5-progress)*h*movement)+lerp(k.startY,k.endY)*h/100;ctx.save();ctx.globalAlpha=alpha;ctx.filter=filters[grade];ctx.translate(w/2+driftX,h/2+driftY);ctx.rotate(lerp(k.startRotation,k.endRotation)*Math.PI/180);ctx.drawImage(im,-iw/2,-ih/2,iw,ih);ctx.restore()};
 const next=i<photos.length-1?imageCache.current.get(photos[i+1].url):undefined;
 const clipTransition=photos[i].transition||transition;
 const transDuration=Math.max(.15,Math.min(photos[i].transitionDuration||.8,clipDuration));
 const transStart=clipDuration-transDuration;
 const q=Math.max(0,Math.min(1,(p*clipDuration-transStart)/transDuration));
 if(next&&p*clipDuration>=transStart){
  if(clipTransition==='crossfade'){
   paint(img,1,1.02,p);paint(next,q,1.02,p,photos[i+1]);
  }else if(clipTransition==='wipe'){
   paint(img,1,1.02,p);ctx.save();ctx.beginPath();ctx.rect(0,0,w*q,h);ctx.clip();paint(next,1,1,p,photos[i+1]);ctx.restore();
  }else if(clipTransition==='zoom'){
   paint(img,1,1.02+q*.12,p);paint(next,q,1.16-q*.14,p,photos[i+1]);
  }else if(clipTransition==='flip'||clipTransition==='page-flip'||clipTransition==='cube'){
   const incoming=q>=.5,frame=incoming?next:img,photo=incoming?photos[i+1]:photos[i],local=incoming?(q-.5)*2:(.5-q)*2;
   ctx.save();ctx.translate(w/2,h/2);ctx.scale(Math.max(.025,local),1);ctx.translate(-w/2,-h/2);paint(frame,1,1.02,p,photo);ctx.restore();
   const shadow=ctx.createLinearGradient(w/2-w*.07,0,w/2+w*.07,0);shadow.addColorStop(0,'rgba(0,0,0,.42)');shadow.addColorStop(.5,'rgba(0,0,0,0)');shadow.addColorStop(1,'rgba(0,0,0,.32)');ctx.fillStyle=shadow;ctx.fillRect(w/2-w*.07,0,w*.14,h);
  }else if(clipTransition==='spin'){
   paint(img,1,1.02,p);ctx.save();ctx.globalAlpha=q;ctx.translate(w/2,h/2);ctx.rotate((1-q)*Math.PI*.65);const z=.55+.45*q;ctx.scale(z,z);ctx.translate(-w/2,-h/2);paint(next,q,1.04,p,photos[i+1]);ctx.restore();
  }else if(clipTransition==='blur'){
   ctx.save();ctx.filter=`blur(${Math.round((1-q)*24)}px)`;paint(img,1,1.02,p);ctx.restore();ctx.save();ctx.filter=`blur(${Math.round((1-q)*18)}px)`;paint(next,q,1.02,p,photos[i+1]);ctx.restore();
  }else if(clipTransition==='glitch'){
   paint(img,1,1.02,p);const slices=12;for(let n=0;n<slices;n++){const y=Math.floor(n*h/slices),sh=Math.ceil(h/slices),shift=(n%3===0?(1-q)*w*.08:0);ctx.save();ctx.beginPath();ctx.rect(0,y,w,sh);ctx.clip();ctx.globalAlpha=q;ctx.translate(shift,0);paint(next,q,1.02,p,photos[i+1]);ctx.restore()}
  }else if(clipTransition==='light-leak'){
   paint(img,1,1.02,p);paint(next,q,1.02,p,photos[i+1]);ctx.save();ctx.globalAlpha=Math.sin(q*Math.PI)*.42;const leak=ctx.createLinearGradient(0,0,w,h);leak.addColorStop(0,'rgba(255,90,30,.95)');leak.addColorStop(.45,'rgba(255,210,120,.55)');leak.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=leak;ctx.fillRect(0,0,w,h);ctx.restore();
  }
 }else{paint(img,1,transition==='zoom'?1.02+p*.13:1.02+p*.035,p)}

 if(grade==='cinematic'){const g=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.22,w/2,h/2,Math.max(w,h)*.72);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.30)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
 if(captions&&words.length){
 let idx=Math.min(words.length-1,Math.floor(t/(total/words.length)));
 if(timedWords.length){
  let found=timedWords.findIndex(x=>t>=x.start&&t<=x.end);
  if(found<0){found=timedWords.findIndex(x=>t<x.start);if(found>0)found=found-1;else if(found<0)found=timedWords.length-1;else found=0}
  idx=Math.max(0,Math.min(timedWords.length-1,found));
 }
 const yCap=h*(position==='top'?.22:position==='center'?.52:.82);
 const fs=fontSize*(w/720);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
 if(mode==='word'&&timedWords.length){
  const winStart=Math.max(0,idx-2),winEnd=Math.min(timedWords.length,idx+3);
  const parts=timedWords.slice(winStart,winEnd);
  ctx.font=`900 ${fs}px Arial`;
  let totalW=0;const widths=parts.map(p=>{const m=ctx.measureText(p.word+' ');totalW+=m.width;return m.width});
  let x=w/2-totalW/2;
  parts.forEach((p,i)=>{
   const active=winStart+i===idx;
   ctx.font=`${active?900:600} ${fs*(active?1.08:0.9)}px Arial`;
   const tw=ctx.measureText(p.word).width;
   if(style!=='minimal'){ctx.strokeStyle='rgba(0,0,0,.9)';ctx.lineWidth=fs*.14;ctx.strokeText(p.word,x+tw/2,yCap)}
   ctx.fillStyle=active?highlight:textColor;ctx.globalAlpha=active?1:0.5;ctx.fillText(p.word,x+tw/2,yCap);ctx.globalAlpha=1;
   x+=widths[i];
  });
 }else{
  let text=timedWords.length?(timedWords[idx]?.word||words[idx]||''):(words[idx]||'');
  if(mode==='phrase'){const group=Math.floor(idx/4)*4;text=timedWords.length?timedWords.slice(group,group+4).map(x=>x.word).join(' '):words.slice(group,group+4).join(' ')}
  if(mode==='sentence'){const ss=script.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[script];let n=0;text=ss.find(s=>{const len=s.trim().split(/\s+/).length;if(idx<n+len)return true;n+=len;return false})?.trim()||text}
  ctx.font=`${style==='minimal'?600:900} ${fs}px Arial`;
  if(style!=='minimal'){ctx.strokeStyle='rgba(0,0,0,.9)';ctx.lineWidth=fs*.15;ctx.strokeText(text,w/2,yCap,w*.88)}
  ctx.fillStyle=style==='bold'&&mode==='word'?highlight:textColor;ctx.fillText(text,w/2,yCap,w*.88);
 }
 }
 if(overlayText.trim()&&t>=overlayStart&&t<=overlayStart+overlayDuration){
  const progress=Math.max(0,Math.min(1,(t-overlayStart)/Math.max(.1,overlayDuration)));
  const ease=1-Math.pow(1-progress,3);
  let shown=overlayText.trim(),alpha=1,offsetY=0,scale=1;
  if(overlayAnimation==='fade')alpha=Math.min(1,progress*5);
  if(overlayAnimation==='slide'){alpha=Math.min(1,progress*4);offsetY=(1-ease)*h*.10}
  if(overlayAnimation==='pop'){scale=.72+ease*.28;alpha=Math.min(1,progress*5)}
  if(overlayAnimation==='typewriter')shown=shown.slice(0,Math.max(1,Math.ceil(shown.length*progress)));
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(w/2,h*(overlayPosition==='top'?.18:overlayPosition==='center'?.48:.78)+offsetY);ctx.scale(scale,scale);
  const size=overlaySize*(w/720);ctx.font=`900 ${size}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=size*.13;ctx.strokeStyle='rgba(0,0,0,.78)';ctx.strokeText(shown,0,0,w*.88);ctx.fillStyle=overlayColor;ctx.fillText(shown,0,0,w*.88);ctx.restore();
 }
 ctx.save();ctx.globalAlpha=watermarkOpacity/100;
 if(watermarkUrl){const wm=watermarkImage.current;if(wm?.complete&&wm.naturalWidth){const mw=Math.min(w*.22,wm.width),mh=mw*wm.height/wm.width;const pad=w*.035;const x=watermarkPosition.includes('left')?pad:w-pad-mw;const y=watermarkPosition.includes('top')?pad:h-pad-mh;ctx.drawImage(wm,x,y,mw,mh)}}
 if(watermarkText.trim()){ctx.font=`700 ${Math.max(16,w*.025)}px Arial`;ctx.textAlign=watermarkPosition.includes('left')?'left':'right';ctx.textBaseline=watermarkPosition.includes('top')?'top':'bottom';ctx.fillStyle='#fff';ctx.shadowColor='#000';ctx.shadowBlur=8;ctx.fillText(watermarkText.trim(),watermarkPosition.includes('left')?w*.035:w*.965,watermarkPosition.includes('top')?h*.035:h*.965,w*.5)}
 ctx.restore();
 if(socialEffects.length){const y=effectPosition==='top'?h*.12:effectPosition==='center'?h*.52:h*.88;const labels:Record<SocialEffect,string>={youtube:'▶  YOUTUBE',subscribe:'SUBSCRIBE',like:'♥  LIKE',follow:'＋ FOLLOW'};const label=socialEffects.map(x=>labels[x]).join('     ');const fs=Math.max(18,w*.035);ctx.save();ctx.font=`800 ${fs}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';const tw=Math.min(w*.9,ctx.measureText(label).width+fs);const bx=(w-tw)/2,by=y-fs*1.05;ctx.fillStyle='rgba(10,10,15,.78)';ctx.beginPath();ctx.roundRect(bx,by,tw,fs*2.1,fs*.45);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(label,w/2,y,tw-fs*.5);ctx.restore()}
 }
 function updateClipTransition(id:string,patch:Partial<Pick<Photo,'transition'|'transitionDuration'>>){setPhotos(items=>items.map(p=>p.id===id?{...p,...patch}:p))}
 function updateClipDuration(id:string,duration:number){setPhotos(items=>items.map(item=>item.id===id?{...item,duration}:item));setStatus('Clip duration updated. Timeline and total video length recalculated.')}
 function updateKeyframes(id:string,patch:Partial<Keyframes>){setPhotos(items=>items.map(item=>item.id===id?{...item,keyframes:{...item.keyframes,...patch}}:item));setStatus('Keyframe animation updated. Preview and export use these settings.')}
 function applyMotionPreset(id:string,preset:'push'|'pull'|'pan-left'|'pan-right'|'tilt'){const presets:Record<typeof preset,Partial<Keyframes>>={push:{startScale:1,endScale:1.3,startX:0,endX:0,startY:0,endY:0,startRotation:0,endRotation:0},pull:{startScale:1.3,endScale:1,startX:0,endX:0,startY:0,endY:0,startRotation:0,endRotation:0},'pan-left':{startScale:1.18,endScale:1.18,startX:8,endX:-8,startY:0,endY:0,startRotation:0,endRotation:0},'pan-right':{startScale:1.18,endScale:1.18,startX:-8,endX:8,startY:0,endY:0,startRotation:0,endRotation:0},tilt:{startScale:1.12,endScale:1.12,startX:0,endX:0,startY:0,endY:0,startRotation:-5,endRotation:5}};updateKeyframes(id,presets[preset])}
 function moveClip(fromId:string,toId:string){if(!fromId||!toId||fromId===toId)return;setPhotos(items=>{const next=[...items],from=next.findIndex(x=>x.id===fromId),to=next.findIndex(x=>x.id===toId);if(from<0||to<0)return items;const [item]=next.splice(from,1);next.splice(to,0,item);return next});setStatus('Timeline clip order updated.')}
 function removeClip(id:string){const name=photos.find(p=>p.id===id)?.file.name||'this image';askConfirm('Delete image','Remove "'+name+'" from the timeline?',()=>{setPhotos(items=>items.filter(item=>item.id!==id));if(selectedClip===id)setSelectedClip('');setStatus('Image removed.')})}
 function seekTo(value:number){const next=Math.max(0,Math.min(total,value));paused.current=next;setTime(next);draw(next)}
 function stop(){cancelAnimationFrame(raf.current);setPlaying(false);paused.current=0;setTime(0);draw(0);void stopPreviewAudio()}
 async function stopPreviewAudio(){try{previewSources.current.forEach(s=>{try{s.stop()}catch{}});previewSources.current=[];if(previewAudio.current){await previewAudio.current.close();previewAudio.current=null}}catch{}}
 function togglePlay(){if(!photos.length){setStatus('Add photos before previewing.');return}if(playing){cancelAnimationFrame(raf.current);setPlaying(false);paused.current=time;void stopPreviewAudio();return}
  started.current=performance.now()-paused.current*1000;setPlaying(true);
  // Mix narration, music and SFX during preview (not only on export)
  void (async()=>{
   try{
    if(!audioClips.length)return;
    const ac=new AudioContext();previewAudio.current=ac;await ac.resume();
    const narrWindows=audioClips.filter(a=>a.role==='narration').map(a=>({start:a.start,end:a.start+Math.max(0,a.trimEnd-a.trimStart)}));
    const t0play=paused.current;
    for(const clip of audioClips){
     const buffer=await ac.decodeAudioData(await clip.file.arrayBuffer());
     const source=ac.createBufferSource(),gain=ac.createGain();source.buffer=buffer;
     let vol=clip.volume;
     if(clip.role==='music'&&narrWindows.some(w=>t0play<w.end&&t0play+1>w.start))vol=clip.volume*0.28;
     gain.gain.value=vol;source.connect(gain);gain.connect(ac.destination);
     const trimEnd=Math.min(clip.trimEnd,buffer.duration);const dur=Math.max(0,trimEnd-clip.trimStart);
     const offsetIntoClip=Math.max(0,t0play-clip.start);
     if(dur>offsetIntoClip&&clip.start<total){
      const when=ac.currentTime+Math.max(0,clip.start-t0play);
      source.start(when,clip.trimStart+offsetIntoClip,Math.max(0.05,dur-offsetIntoClip));
      previewSources.current.push(source);
     }
    }
   }catch{/* preview audio optional */}
  })();
  const tick=()=>{const t=Math.min((performance.now()-started.current)/1000,total);setTime(t);draw(t);if(t>=total){setPlaying(false);paused.current=0;void stopPreviewAudio();return}raf.current=requestAnimationFrame(tick)};raf.current=requestAnimationFrame(tick)}
 function applyStoryArrangement(){
  if(!photos.length){setStatus('Add images before applying a story arrangement.');return}
  const durs=storyDurations(photos.length,seconds);
  setPhotos(items=>items.map((p,i)=>({...p,duration:durs[i]??seconds,keyframes:cinematicKeyframes(i),transition:connectingTransition(i),transitionDuration:0.65+(i%3)*0.12})));
  setMotion('kenburns');setGrade('cinematic');setCaptions(true);setMode('word');
  setStatus('Story arrangement applied: varied clip lengths, connecting transitions, and cinematic motion paths.');
 }

 function askConfirm(title:string,message:string,onConfirm:()=>void){setConfirmDialog({title,message,onConfirm})}
 function createNewVideo(){
  askConfirm('Create new video','Start a blank project? Unsaved changes in this session will be cleared. Saved projects in My projects are kept.',()=>{
   stop();void stopPreviewAudio();
   photos.forEach(p=>URL.revokeObjectURL(p.url));audioClips.forEach(a=>URL.revokeObjectURL(a.url));if(watermarkUrl)URL.revokeObjectURL(watermarkUrl);
   imageCache.current.clear();watermarkImage.current=null;
   setPhotos([]);setSelectedClip('');setDraggedClip('');setAudio(null);setAudioUrl('');setAudioClips([]);
   setScript('');setTimedWords([]);setTime(0);setPlaying(false);setWatermarkFile(null);setWatermarkUrl('');setWatermarkText('');
   setOverlayText('');setSocialEffects([]);setProjectName('Untitled video');setActiveProjectId('');setShowProjects(false);
   setStatus('New video started. Upload images to begin.');
  });
 }
 function fitClipsToDuration(target:number){
  if(!photos.length||target<=0)return;
  const sum=photos.reduce((s,p)=>s+p.duration,0)||1;
  setPhotos(items=>items.map(p=>({...p,duration:Math.max(1.2,Math.round((p.duration/sum)*target*10)/10)})));
 }



 function previewVoice(){
  if(!script.trim()){setStatus('Write a script before previewing a voice.');return}
  if(voiceEngine==='edge'){
   // Quick browser preview approximating selected AI voice name when a Microsoft system voice exists
   if(!window.speechSynthesis){setStatus('Preview needs browser speech, or click Generate voice-over for full AI audio.');return}
   window.speechSynthesis.cancel();
   const u=new SpeechSynthesisUtterance(script.trim());
   const hint=selectedVoice.replace('en-US-','').replace('en-GB-','').replace('Neural','');
   const v=voices.find(x=>new RegExp(hint,'i').test(x.name))||voices.find(x=>/microsoft/i.test(x.name))||voices[0];
   if(v)u.voice=v;u.rate=voiceRate;u.onend=()=>setStatus('Preview finished. Generate voice-over to place AI audio on the timeline.');
   setStatus(`Previewing (system match for ${selectedVoice})…`);window.speechSynthesis.speak(u);return;
  }
  if(!window.speechSynthesis){setStatus('Speech synthesis is not available in this browser.');return}
  window.speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(script.trim());
  const v=voices.find(x=>x.voiceURI===selectedVoice||x.name===selectedVoice)||voices[0];
  if(v)u.voice=v;u.rate=voiceRate;u.onend=()=>setStatus('Voice preview finished.');
  setStatus(`Speaking with ${v?.name||'default system voice'}…`);window.speechSynthesis.speak(u);
 }

 async function generateVoiceOver(){
  if(!script.trim()){setStatus('Write a script before generating a voice-over.');return}
  setGeneratingVoice(true);setStatus('Generating AI voice-over and syncing captions to video…');
  try{
   const text=script.trim();
   if(voiceEngine==='edge'){
    const rate=voiceRate;
    const res=await fetch('/api/tts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,voice:selectedVoice,rate})});
    const data=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(data.error||'AI voice server failed. Is the API running with edge-tts installed?');
    const bin=atob(data.audioBase64);const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    const blob=new Blob([bytes],{type:data.mimeType||'audio/mpeg'});
    const file=new File([blob],'frameflow-ai-voice.mp3',{type:blob.type});
    const url=URL.createObjectURL(file);
    // Decode for waveform + duration
    const ctx=new AudioContext();const buffer=await ctx.decodeAudioData(await blob.arrayBuffer());
    const channel=buffer.getChannelData(0),bars=72,step=Math.max(1,Math.floor(channel.length/bars)),waveform:number[]=[];
    for(let i=0;i<bars;i++){let peak=0;for(let j=i*step;j<Math.min(channel.length,(i+1)*step);j+=8)peak=Math.max(peak,Math.abs(channel[j]||0));waveform.push(peak)}
    const duration=buffer.duration;await ctx.close();
    const words:TimedWord[]=Array.isArray(data.words)?data.words.map((x:any)=>({word:String(x.word),start:Number(x.start),end:Number(x.end)})):[];
    setTimedWords(words);setCaptions(true);setMode('word');
    const clip:AudioClip={id:Math.random().toString(36).slice(2),file,url,duration,start:0,trimStart:0,trimEnd:duration,volume:1,waveform,role:'narration'};
    setAudioClips(items=>[...items.filter(a=>a.role!=='narration'),clip]);setAudio(file);setAudioUrl(url);
    if(fitVideoToVoice&&photos.length){fitClipsToDuration(duration);setStatus(`AI voice (${selectedVoice}) added · ${words.length} caption words synced · video length matched to ${duration.toFixed(1)}s narration.`)}
    else setStatus(`AI voice (${selectedVoice}) added with ${words.length} caption timestamps synced to the audio.`);
   }else{
    // Browser Microsoft / system voices — timed captions follow estimated speech; preview speaks in sync on play is best-effort
    if(!window.speechSynthesis)throw new Error('Browser speech synthesis unavailable. Use AI (Edge) voices instead.');
    window.speechSynthesis.cancel();
    const v=voices.find(x=>x.voiceURI===selectedVoice||x.name===selectedVoice)||voices[0];
    const words=text.split(/\s+/).filter(Boolean);
    const wpm=165*voiceRate;const secPerWord=60/Math.max(80,wpm);
    let t=0;const timed:TimedWord[]=words.map(word=>{const start=t;const dur=Math.max(0.12,word.replace(/[^a-zA-Z0-9]/g,'').length*0.045+secPerWord*0.55);t+=dur;return{word,start,end:t}});
    setTimedWords(timed);setCaptions(true);setMode('word');
    if(fitVideoToVoice&&photos.length)fitClipsToDuration(t);
    const u=new SpeechSynthesisUtterance(text);if(v)u.voice=v;u.rate=voiceRate;
    await new Promise<void>((resolve,reject)=>{u.onend=()=>resolve();u.onerror=()=>reject(new Error('Speech failed'));window.speechSynthesis.speak(u)});
    setStatus(`Browser voice ${v?.name||''} previewed · ${timed.length} caption words timed to speech. For a real audio track on the timeline, use AI (Edge) voices.`);
   }
  }catch(err){setStatus(err instanceof Error?err.message:'Could not generate voice-over.')}
  finally{setGeneratingVoice(false)}
 }

 async function exportVideo(){
  if(!photos.length){setStatus('Add photos before exporting.');return}
  const c=canvas.current;if(!c||!c.captureStream||!window.MediaRecorder){setStatus('Video export requires a recent desktop Chrome or Edge browser.');return}
  setBusy(true);setStatus('Preparing audio tracks and rendering video…');
  const stream=c.captureStream(fps);let ac:AudioContext|null=null;
  try{
   if(audioClips.length){
    ac=new AudioContext();const destination=ac.createMediaStreamDestination();await ac.resume();
    const narrWindows=audioClips.filter(a=>a.role==='narration').map(a=>({start:a.start,end:a.start+Math.max(0,a.trimEnd-a.trimStart)}));
    for(const clip of audioClips){
     const buffer=await ac.decodeAudioData(await clip.file.arrayBuffer());
     const source=ac.createBufferSource(),gain=ac.createGain();source.buffer=buffer;
     const baseVol=clip.volume;
     if(clip.role==='music'&&narrWindows.length){
      gain.gain.setValueAtTime(baseVol,ac.currentTime);
      for(const w of narrWindows){
       const t0=ac.currentTime+0.12+w.start,t1=ac.currentTime+0.12+w.end;
       if(t1>ac.currentTime){
        gain.gain.setValueAtTime(baseVol,Math.max(ac.currentTime,t0-0.25));
        gain.gain.linearRampToValueAtTime(baseVol*0.22,Math.max(ac.currentTime,t0));
        gain.gain.setValueAtTime(baseVol*0.22,t1);
        gain.gain.linearRampToValueAtTime(baseVol,t1+0.35);
       }
      }
     }else{gain.gain.value=baseVol}
     source.connect(gain);gain.connect(destination);
     const trimEnd=Math.min(clip.trimEnd,buffer.duration),duration=Math.max(0,trimEnd-clip.trimStart);
     if(duration>0&&clip.start<total)source.start(ac.currentTime+0.12+clip.start,clip.trimStart,Math.min(duration,total-clip.start));
    }
    destination.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
   }
  }catch{setStatus('One or more audio tracks could not be mixed. Continuing with available audio.')}
  const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')?'video/webm;codecs=vp9,opus':'video/webm';
  const rec=new MediaRecorder(stream,{mimeType:mime}),chunks:BlobPart[]=[];
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  rec.onstop=async()=>{
   const blob=new Blob(chunks,{type:'video/webm'});stream.getTracks().forEach(t=>t.stop());ac?.close();
   try{setStatus('Converting your video to MP4…');const form=new FormData();form.append('file',blob,'frameflow-video.webm');const response=await fetch('/api/convert',{method:'POST',body:form});if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||'MP4 conversion service is unavailable.')}const mp4=await response.blob();const url=URL.createObjectURL(mp4);const a=document.createElement('a');a.href=url;a.download='frameflow-video.mp4';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);setStatus('MP4 export complete with your arranged audio tracks.')}
   catch(error){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='frameflow-video.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);setStatus(error instanceof Error?`${error.message} Downloaded WebM instead.`:'MP4 conversion failed. Downloaded WebM instead.')}
   finally{setBusy(false);stop()}
  };
  rec.start(250);const start=performance.now();const render=(now:number)=>{const t=Math.min((now-start)/1000,total);setTime(t);draw(t);if(t>=total){rec.stop();return}raf.current=requestAnimationFrame(render)};raf.current=requestAnimationFrame(render);
 }
 function dictation(){const SR=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;if(!SR){setStatus('Live dictation is unavailable in this browser. Type or paste your transcript.');return}const r=new SR();r.continuous=true;r.interimResults=false;r.lang='en-US';r.onresult=(e:any)=>{let s='';for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)s+=e.results[i][0].transcript+' ';setScript(v=>(v+' '+s).trim())};r.onerror=()=>setStatus('Microphone permission or recognition error.');r.start();setStatus('Listening… speak into your microphone.');}

 async function transcribeAudio(){
  if(!audio){setStatus('Upload a voice-over file first.');return}
  setTranscribing(true);setStatus('Transcribing your voice-over and generating word timestamps…');
  try{
   const form=new FormData();form.append('file',audio);
   const response=await fetch('/api/transcribe',{method:'POST',body:form});
   if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||'Transcription service failed.')}
   const data=await response.json();
   if(!Array.isArray(data.words)||!data.words.length)throw new Error('No word timestamps were returned. Try a clearer recording.');
   setTimedWords(data.words.map((x:any)=>({word:String(x.word).trim(),start:Number(x.start),end:Number(x.end)})));
   setScript(data.text||data.words.map((x:any)=>x.word).join(' '));
   setStatus(`Transcription complete: ${data.words.length} timed words synced to your audio.`);
  }catch(err){setStatus(err instanceof Error?err.message:'Could not transcribe audio. Check the transcription server setup.')}
  finally{setTranscribing(false)}
 }
 function updateWatermark(file?:File){if(!file)return;if(!file.type.startsWith('image/')){setStatus('Watermark logo must be an image file.');return}if(watermarkUrl)URL.revokeObjectURL(watermarkUrl);setWatermarkFile(file);setWatermarkUrl(URL.createObjectURL(file));setStatus('Watermark image added to preview and export.')}
 function toggleEffect(effect:SocialEffect){setSocialEffects(v=>v.includes(effect)?v.filter(x=>x!==effect):[...v,effect])}
 const progress=time/total*100;
 return <div className="app"><header><a className="brand"><span className="logo"><Clapperboard size={19}/></span> FRAMEFLOW <em>STUDIO</em></a><div className="header-actions"><button className="secondary" onClick={createNewVideo}>Create new video</button><button className="secondary" onClick={()=>{setShowProjects(v=>!v);void refreshSavedProjects()}}>My projects ({savedProjects.length})</button><button className="secondary" onClick={saveProject} disabled={savingProject||loadingProject}>{savingProject?'Saving…':'Save project'}</button><button className="primary" onClick={exportVideo} disabled={busy}><Download size={15}/>{busy?'Rendering…':'Export video'}</button></div></header><main><section className="project-bar"><div className="project-name-field"><label htmlFor="project-name">PROJECT NAME</label><input id="project-name" value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="Name your video project"/></div><div className="project-actions"><button className="secondary" onClick={createNewVideo}>Create new video</button><button className="secondary" onClick={saveProject} disabled={savingProject}>{savingProject?'Saving…':'Save changes'}</button><button className="secondary" onClick={()=>{setShowProjects(v=>!v);void refreshSavedProjects()}}>Open saved project</button></div></section>{showProjects&&<section className="saved-projects card"><div className="saved-projects-heading"><div><h2>Saved projects</h2><p>Stored privately in this browser on this device.</p></div><button className="icon-button" onClick={()=>setShowProjects(false)} aria-label="Close saved projects"><X size={17}/></button></div>{savedProjects.length?savedProjects.map(project=><div className="saved-project-row" key={project.id}><div><b>{project.name}</b><small>{new Date(project.updatedAt).toLocaleString()} · {project.payload.photos.length} images</small></div><button className="secondary" onClick={()=>void openSavedProject(project.id)} disabled={loadingProject}>{loadingProject?'Opening…':'Open'}</button><button className="danger" onClick={()=>void removeSavedProject(project.id)} title="Delete saved project"><Trash2 size={14}/></button></div>):<p className="empty">No saved projects yet. Use Save project to store your first edit.</p>}</section>}<div className="hero"><div className="eyebrow"><Sparkles size={14}/> AUTOMATIC VIDEO CREATION</div><h1 className="hero-title">Your images.<br/><span>Your story in motion.</span></h1><p>Build cinematic videos from photos, narration and animated captions.</p></div>
 <div className="layout"><aside className="side"><section className="card"><Heading n="01" title="Media library" desc="Upload photos for your video"/><button className="drop" onClick={()=>imagesInput.current?.click()}><ImagePlus/><b>Upload images</b><small>Choose multiple JPG, PNG or WEBP files</small></button><input ref={imagesInput} hidden type="file" accept="image/*" multiple onChange={e=>addFiles(e.target.files)}/><div className="medialist">{photos.map((p,i)=><div className={'media '+(selectedPhoto?.id===p.id?'media-active':'')} key={p.id} onClick={()=>setSelectedClip(p.id)}><img src={p.url}/><span>{i+1}. {p.file.name}</span><button onClick={()=>removeClip(p.id)}><Trash2 size={14}/></button></div>)}{!photos.length&&<p className="empty">Your images will appear here.</p>}</div><div className="line"/><Heading n="02" title="Voice-over" desc="Add narration or music"/><button className="secondary full" onClick={()=>multiAudioInput.current?.click()}><AudioLines size={16}/>Add audio tracks</button><input ref={multiAudioInput} hidden type="file" accept="audio/*" multiple onChange={e=>{void addAudioFiles(e.target.files);e.currentTarget.value=''}}/><input ref={audioInput} hidden type="file" accept="audio/*" onChange={e=>{void addAudioFiles(e.target.files)}}/>{audioClips.map((clip,index)=><div className="audio-clip-editor" key={clip.id}><div className="audio-clip-title"><Music2 size={13}/><b>{index+1}. {clip.file.name}</b><button onClick={()=>removeAudioClip(clip.id)} title="Remove audio"><X size={13}/></button></div><div className="waveform" aria-label="Audio waveform">{clip.waveform.map((v,i)=><i key={i} style={{height:`${Math.max(8,v*100)}%`}}/>)}</div><div className="audio-clip-controls"><label>Start <b>{clip.start.toFixed(1)}s</b><input type="range" min="0" max={Math.max(0,total)} step=".1" value={Math.min(clip.start,total)} onChange={e=>updateAudioClip(clip.id,{start:+e.target.value})}/></label><label>Trim in <b>{clip.trimStart.toFixed(1)}s</b><input type="range" min="0" max={Math.max(.1,clip.duration-.1)} step=".1" value={Math.min(clip.trimStart,clip.duration-.1)} onChange={e=>updateAudioClip(clip.id,{trimStart:Math.min(+e.target.value,clip.trimEnd-.1)})}/></label><label>Trim out <b>{clip.trimEnd.toFixed(1)}s</b><input type="range" min=".1" max={clip.duration} step=".1" value={Math.max(.1,clip.trimEnd)} onChange={e=>updateAudioClip(clip.id,{trimEnd:Math.max(+e.target.value,clip.trimStart+.1)})}/></label><label>Volume <b>{Math.round(clip.volume*100)}%</b><input type="range" min="0" max="1.5" step=".05" value={clip.volume} onChange={e=>updateAudioClip(clip.id,{volume:+e.target.value})}/></label><label>Track role<select value={clip.role||'music'} onChange={e=>updateAudioClip(clip.id,{role:e.target.value as AudioRole})}><option value="narration">Narration / VO</option><option value="music">Background music</option><option value="sfx">Sound effect</option></select></label></div></div>)}{!audioClips.length&&<p className="note">Add multiple audio clips. Each track has its own start position, trim points and volume.</p>}
 <div className="line"/>
 <Heading n="02b" title="AI / free voices" desc="Microsoft neural voices + browser voices"/>
 <p className="note">AI (Edge) voices use free Microsoft neural TTS (Clipchamp-class: Aria, Jenny, Guy, Ava…). Audio is placed on the timeline as <b>narration</b>, captions sync word-by-word, and the video length can match the voice.</p>
 <label>Engine</label>
 <select value={voiceEngine} onChange={e=>setVoiceEngine(e.target.value as 'edge'|'browser')}>
  <option value="edge">AI Microsoft voices (recommended)</option>
  <option value="browser">Browser / system voices</option>
 </select>
 <label>Voice</label>
 <select value={selectedVoice} onChange={e=>setSelectedVoice(e.target.value)}>
  {voiceEngine==='edge'
   ?(edgeVoices.length?edgeVoices:[{id:'en-US-AriaNeural',name:'Aria',locale:'en-US',gender:'Female',style:'News'},{id:'en-US-JennyNeural',name:'Jenny',locale:'en-US',gender:'Female',style:'General'},{id:'en-US-GuyNeural',name:'Guy',locale:'en-US',gender:'Male',style:'News'},{id:'en-US-AvaNeural',name:'Ava',locale:'en-US',gender:'Female',style:'Conversation'},{id:'en-US-AndrewNeural',name:'Andrew',locale:'en-US',gender:'Male',style:'Conversation'},{id:'en-US-EmmaNeural',name:'Emma',locale:'en-US',gender:'Female',style:'Conversation'},{id:'en-US-BrianNeural',name:'Brian',locale:'en-US',gender:'Male',style:'Conversation'}]).map(v=><option key={v.id} value={v.id}>{v.name} · {v.gender} · {v.style}</option>)
   :(voices.length?voices.map(v=><option key={v.voiceURI||v.name} value={v.voiceURI||v.name}>{(/microsoft/i.test(v.name)?'★ ':'')+v.name} ({v.lang})</option>):<option value="">Loading system voices…</option>)}
 </select>
 <label>Speaking rate <b>{voiceRate.toFixed(2)}x</b></label>
 <input className="range" type="range" min="0.7" max="1.3" step="0.05" value={voiceRate} onChange={e=>setVoiceRate(+e.target.value)}/>
 <label className="caption-switch"><span>Match video length to voice-over</span><input type="checkbox" checked={fitVideoToVoice} onChange={e=>setFitVideoToVoice(e.target.checked)}/></label>
 <div className="transcribe-row">
  <button className="secondary" type="button" onClick={previewVoice} disabled={!script.trim()}>Preview voice</button>
  <button className="secondary" type="button" onClick={()=>void generateVoiceOver()} disabled={!script.trim()||generatingVoice}>{generatingVoice?'Generating…':'Generate voice-over'}</button>
 </div>
 </section>
 <section className="card"><Heading n="03" title="Video settings" desc="Choose your video format"/><label>Aspect ratio</label><div className="ratios">{(['portrait','landscape','square'] as Aspect[]).map(a=><button className={aspect===a?'chosen':''} onClick={()=>setAspect(a)}><i className={a}/><b>{a==='portrait'?'9:16':a==='landscape'?'16:9':'1:1'}</b><small>{a==='portrait'?'Shorts / Reels':a==='landscape'?'YouTube':'Square'}</small></button>)}</div><label>Seconds per image <b>{seconds}s</b></label><input className="range" type="range" min="2" max="10" value={seconds} onChange={e=>setSeconds(+e.target.value)}/><label>Transition</label><select value={transition} onChange={e=>setTransition(e.target.value)}><option value="crossfade">Cinematic crossfade</option><option value="zoom">Zoom movement</option><option value="wipe">Smooth wipe</option><option value="flip">3D-style flip</option></select><label>Image movement</label><select value={motion} onChange={e=>setMotion(e.target.value as Motion)}><option value="kenburns">Cinematic slow zoom</option><option value="pan">Gentle pan</option><option value="static">No movement</option></select><label>Colour grade</label><select value={grade} onChange={e=>setGrade(e.target.value as Grade)}><option value="natural">Natural</option><option value="cinematic">Cinematic + vignette</option><option value="warm">Warm</option><option value="cool">Cool</option><option value="mono">Black &amp; white</option></select></section></aside>
 <section className="center"><section className="card preview-card"><div className="preview-head"><div><h2>Video preview</h2><p>Live composition preview</p></div><span className="live">● LIVE</span></div><div className={'canvasbox '+aspect}><canvas ref={canvas}/>{!photos.length&&<div className="canvas-placeholder"><Clapperboard size={32}/><b>Your story starts here</b><small>Upload photos to preview</small></div>}</div><div className="controls"><button className="play" onClick={togglePlay}>{playing?<Pause size={17}/>:<Play size={17}/>}</button><button className="reset" onClick={stop}>Reset</button><div className="progress"><div><i style={{width:progress+'%'}}/></div><small>{time.toFixed(1)}s <span>{total.toFixed(1)}s</span></small></div></div></section>
 <section className="card timeline-card"><div className="timeline-heading"><div><Heading n="TIMELINE" title="Edit your sequence" desc="Reorder clips, set individual durations and scrub your video"/></div><div className="timeline-total">{photos.length} clips · {total.toFixed(1)} sec</div></div><div className="timeline-toolbar"><span><b>VIDEO TRACK</b><small>Drag clips to reorder</small></span><span>{selectedPhoto?`Selected: ${selectedPhoto.file.name}`:'No clip selected'}</span></div><div className="clip-track">{photos.map((clip,index)=><div key={clip.id} className={'timeline-clip '+(selectedPhoto?.id===clip.id?'active':'')} style={{flexGrow:clip.duration,flexBasis:0}} draggable onDragStart={()=>setDraggedClip(clip.id)} onDragOver={e=>e.preventDefault()} onDrop={()=>{moveClip(draggedClip,clip.id);setDraggedClip('')}} onClick={()=>{setSelectedClip(clip.id);const start=photos.slice(0,index).reduce((sum,item)=>sum+item.duration,0);seekTo(start)}}><img src={clip.url} alt=""/><div className="clip-info"><b>{index+1}. {clip.file.name}</b><small>{clip.duration.toFixed(1)}s</small></div><button title="Remove clip" onClick={e=>{e.stopPropagation();removeClip(clip.id)}}><X size={12}/></button></div>)}{!photos.length&&<div className="timeline-empty">Upload images to create your first timeline clips.</div>}</div><div className="timeline-scrub"><label>PLAYHEAD</label><input aria-label="Timeline playhead" type="range" min="0" max={total} step="0.1" value={Math.min(time,total)} onChange={e=>seekTo(Number(e.target.value))}/><output>{time.toFixed(1)}s / {total.toFixed(1)}s</output></div>{selectedPhoto&&<div className="clip-properties"><div><label>Selected clip duration</label><b>{selectedPhoto.duration.toFixed(1)} seconds</b></div><input aria-label="Selected clip duration" type="range" min="1" max="20" step="0.5" value={selectedPhoto.duration} onChange={e=>updateClipDuration(selectedPhoto.id,Number(e.target.value))}/><button className="secondary" onClick={()=>updateClipDuration(selectedPhoto.id,seconds)}>Reset to {seconds}s</button></div>}{selectedPhoto&&<div className="clip-transition-settings"><div><label>Transition to next image</label><select value={selectedPhoto.transition||'crossfade'} onChange={e=>updateClipTransition(selectedPhoto.id,{transition:e.target.value as TransitionType})}><option value="crossfade">Cinematic crossfade</option><option value="wipe">Smooth wipe</option><option value="zoom">Zoom transition</option><option value="flip">Flip</option><option value="page-flip">Page flip</option><option value="cube">Cube-style turn (2D simulation)</option><option value="spin">Spin</option><option value="blur">Motion blur</option><option value="glitch">Glitch</option><option value="light-leak">Light leak</option></select></div><div><label>Transition duration · {(selectedPhoto.transitionDuration||.8).toFixed(1)}s</label><input type="range" min=".2" max={Math.max(.2,Math.min(3,selectedPhoto.duration))} step=".1" value={Math.min(selectedPhoto.transitionDuration||.8,Math.max(.2,Math.min(3,selectedPhoto.duration)))} onChange={e=>updateClipTransition(selectedPhoto.id,{transitionDuration:+e.target.value})}/></div><p className="keyframe-note">Each image has its own transition into the next image. The final image has no outgoing transition.</p></div>}{selectedPhoto&&<div className="keyframe-panel"><div className="keyframe-head"><div><b><Sparkles size={14}/> Keyframe animation</b><small>Animate this image from its start state to its end state.</small></div><button className="secondary" onClick={()=>updateKeyframes(selectedPhoto.id,{startScale:1,endScale:1,startX:0,endX:0,startY:0,endY:0,startRotation:0,endRotation:0})}>Reset</button></div><div className="preset-row">{([{id:'push',label:'Zoom in'},{id:'pull',label:'Zoom out'},{id:'pan-left',label:'Pan left'},{id:'pan-right',label:'Pan right'},{id:'tilt',label:'Tilt'}] as const).map(p=><button key={p.id} className="preset-chip" onClick={()=>applyMotionPreset(selectedPhoto.id,p.id)}>{p.label}</button>)}</div><div className="keyframe-grid"><div className="keyframe-group"><b>START KEYFRAME</b><label>Scale · {selectedPhoto.keyframes.startScale.toFixed(2)}×<input type="range" min="0.8" max="1.8" step=".01" value={selectedPhoto.keyframes.startScale} onChange={e=>updateKeyframes(selectedPhoto.id,{startScale:+e.target.value})}/></label><label>Horizontal · {selectedPhoto.keyframes.startX}%<input type="range" min="-30" max="30" value={selectedPhoto.keyframes.startX} onChange={e=>updateKeyframes(selectedPhoto.id,{startX:+e.target.value})}/></label><label>Vertical · {selectedPhoto.keyframes.startY}%<input type="range" min="-30" max="30" value={selectedPhoto.keyframes.startY} onChange={e=>updateKeyframes(selectedPhoto.id,{startY:+e.target.value})}/></label><label>Rotation · {selectedPhoto.keyframes.startRotation}°<input type="range" min="-20" max="20" value={selectedPhoto.keyframes.startRotation} onChange={e=>updateKeyframes(selectedPhoto.id,{startRotation:+e.target.value})}/></label></div><div className="keyframe-group"><b>END KEYFRAME</b><label>Scale · {selectedPhoto.keyframes.endScale.toFixed(2)}×<input type="range" min="0.8" max="1.8" step=".01" value={selectedPhoto.keyframes.endScale} onChange={e=>updateKeyframes(selectedPhoto.id,{endScale:+e.target.value})}/></label><label>Horizontal · {selectedPhoto.keyframes.endX}%<input type="range" min="-30" max="30" value={selectedPhoto.keyframes.endX} onChange={e=>updateKeyframes(selectedPhoto.id,{endX:+e.target.value})}/></label><label>Vertical · {selectedPhoto.keyframes.endY}%<input type="range" min="-30" max="30" value={selectedPhoto.keyframes.endY} onChange={e=>updateKeyframes(selectedPhoto.id,{endY:+e.target.value})}/></label><label>Rotation · {selectedPhoto.keyframes.endRotation}°<input type="range" min="-20" max="20" value={selectedPhoto.keyframes.endRotation} onChange={e=>updateKeyframes(selectedPhoto.id,{endRotation:+e.target.value})}/></label></div></div><p className="keyframe-note">Smooth ease-in/ease-out interpolation is applied between the two keyframes. Adjust the playhead to preview the movement.</p></div>}{audioClips.map((clip,index)=><div className="audio-track" key={clip.id}><span><Music2 size={14}/> AUDIO {index+1}</span><div className="audio-track-clip" style={{marginLeft:`${Math.min(80,clip.start/total*80)}%`,width:`${Math.max(8,Math.min(100-clip.start/total*100,(clip.trimEnd-clip.trimStart)/total*100))}%`}}>{clip.file.name} · {clip.start.toFixed(1)}s</div></div>)}{!audioClips.length&&<div className="audio-track"><span><Music2 size={14}/> AUDIO TRACKS</span><small>Add narration, music or sound effects from Voice-over.</small></div>}</section>
 <section className="card"><Heading n="04" title="Automatic captions" desc="Type or dictate what you say"/><div className="caption-switch"><span>Show captions on video</span><input type="checkbox" checked={captions} onChange={e=>setCaptions(e.target.checked)}/></div><textarea value={script} onChange={e=>setScript(e.target.value)} placeholder="Type or paste your voice-over transcript…"/><div className="script-meta">{words.length} words · estimated timing <button onClick={dictation}><Mic size={13}/> Dictate</button><button onClick={()=>setScript('')}>Clear</button></div><div className="options"><div><label>Caption timing</label><select value={mode} onChange={e=>setMode(e.target.value as Mode)}><option value="word">Word by word</option><option value="phrase">Short phrases</option><option value="sentence">Full sentences</option></select></div><div><label>Caption style</label><select value={style} onChange={e=>setStyle(e.target.value as Style)}><option value="bold">Bold creator</option><option value="classic">Classic subtitle</option><option value="minimal">Minimal clean</option></select></div><div><label>Position</label><select value={position} onChange={e=>setPosition(e.target.value)}><option value="bottom">Bottom</option><option value="center">Centre</option><option value="top">Top</option></select></div><div><label>Font size: {fontSize}px</label><input className="range" type="range" min="18" max="54" value={fontSize} onChange={e=>setFontSize(+e.target.value)}/></div><div><label>Text colour</label><input type="color" value={textColor} onChange={e=>setTextColor(e.target.value)}/></div><div><label>Highlight colour</label><input type="color" value={highlight} onChange={e=>setHighlight(e.target.value)}/></div></div><div className="transcribe-row"><button className="secondary" onClick={transcribeAudio} disabled={!audio||transcribing}><AudioLines size={15}/>{transcribing?'Transcribing…':'Transcribe uploaded audio'}</button><small>{timedWords.length?`${timedWords.length} word timestamps synced`:'Uses your configured transcription server'}</small></div><p className="note"><Captions size={14}/> Configure the optional transcription server and API key in README for automatic word-level timing. Otherwise captions use estimated timing.</p></section>
 <section className="card"><Heading n="05" title="Animated text overlay" desc="Add an animated title, hook or callout"/><textarea value={overlayText} onChange={e=>setOverlayText(e.target.value)} placeholder="Type your video title or an important message…"/><div className="options"><div><label>Animation</label><select value={overlayAnimation} onChange={e=>setOverlayAnimation(e.target.value as TextAnimation)}><option value="fade">Fade in</option><option value="slide">Slide up</option><option value="pop">Pop / scale</option><option value="typewriter">Typewriter</option></select></div><div><label>Position</label><select value={overlayPosition} onChange={e=>setOverlayPosition(e.target.value)}><option value="top">Top</option><option value="center">Centre</option><option value="bottom">Bottom</option></select></div><div><label>Start time: {overlayStart.toFixed(1)}s</label><input className="range" type="range" min="0" max={Math.max(0,total-.1)} step=".1" value={Math.min(overlayStart,total-.1)} onChange={e=>setOverlayStart(+e.target.value)}/></div><div><label>Duration: {overlayDuration.toFixed(1)}s</label><input className="range" type="range" min=".5" max="15" step=".5" value={overlayDuration} onChange={e=>setOverlayDuration(+e.target.value)}/></div><div><label>Text size: {overlaySize}px</label><input className="range" type="range" min="24" max="100" value={overlaySize} onChange={e=>setOverlaySize(+e.target.value)}/></div><div><label>Text colour</label><input type="color" value={overlayColor} onChange={e=>setOverlayColor(e.target.value)}/></div></div><p className="note">The animated title is drawn into the canvas, so it appears in preview and the exported video. Its start and duration use the project timeline.</p></section>
 <section className="card"><Heading n="06" title="Watermark" desc="Brand your videos with a logo or text"/><label>Watermark text</label><input className="text-input" value={watermarkText} onChange={e=>setWatermarkText(e.target.value)} placeholder="e.g. @YourChannelName"/><label>Upload watermark image</label><button className="secondary full" onClick={()=>watermarkInput.current?.click()}><Upload size={15}/>{watermarkFile?'Replace watermark image':'Upload logo / watermark'}</button><input ref={watermarkInput} hidden type="file" accept="image/*" onChange={e=>updateWatermark(e.target.files?.[0])}/>{watermarkFile&&<div className="audio-name">{watermarkFile.name}<button onClick={()=>{if(watermarkUrl)URL.revokeObjectURL(watermarkUrl);setWatermarkFile(null);setWatermarkUrl('')}}><X size={13}/></button></div>}<div className="options"><div><label>Position</label><select value={watermarkPosition} onChange={e=>setWatermarkPosition(e.target.value)}><option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option><option value="top-right">Top right</option><option value="top-left">Top left</option></select></div><div><label>Opacity: {watermarkOpacity}%</label><input className="range" type="range" min="10" max="100" value={watermarkOpacity} onChange={e=>setWatermarkOpacity(+e.target.value)}/></div></div><p className="note">Watermark text and logo appear in preview and export.</p></section>
 <section className="card"><Heading n="07" title="Social call-to-action effects" desc="Add creator prompts over your video"/><div className="effect-grid">{([{id:'youtube',label:'YouTube',icon:<Youtube size={18}/>},{id:'subscribe',label:'Subscribe',icon:<span className="subscribe-icon">▶</span>},{id:'like',label:'Like',icon:<Heart size={18}/>},{id:'follow',label:'Follow',icon:<UserPlus size={18}/>} ] as {id:SocialEffect,label:string,icon:ReactNode}[]).map(e=><button className={socialEffects.includes(e.id)?'effect-tile selected':'effect-tile'} onClick={()=>toggleEffect(e.id)}>{e.icon}<span>{e.label}</span>{socialEffects.includes(e.id)&&<b>✓</b>}</button>)}</div><label>Effect position</label><select value={effectPosition} onChange={e=>setEffectPosition(e.target.value)}><option value="bottom">Bottom</option><option value="center">Centre</option><option value="top">Top</option></select><p className="note">Selected prompts are burned into the preview and exported video.</p></section>
 <section className="card export"><Heading n="08" title="Export your video" desc="Render your composition"/><div className="options export-options"><div><label>Resolution</label><select value={resolution} onChange={e=>setResolution(e.target.value as '1080'|'720')}><option value="1080">1080p Full HD</option><option value="720">720p HD</option></select></div><div><label>Frame rate</label><select value={fps} onChange={e=>setFps(Number(e.target.value) as 30|60)}><option value={30}>30 FPS</option><option value={60}>60 FPS</option></select></div></div><div><b>MP4 · H.264 · {resolution}p · {fps} FPS</b><button className="primary" onClick={exportVideo} disabled={busy||!photos.length}><Download size={15}/>{busy?'Rendering…':'Export video'}</button></div><p>MP4 is produced by the optional FFmpeg server. If it is unavailable, FrameFlow automatically downloads a WebM fallback.</p></section></section>
 <aside className="side right"><section className="card"><Heading n="✦" title="Quick actions" desc="Speed up your workflow"/><button className="quick" onClick={applyStoryArrangement}><Sparkles size={15}/> Arrange as a story</button><button className="quick" onClick={()=>imagesInput.current?.click()}><Plus size={15}/> Add more images</button><button className="quick" onClick={()=>{setCaptions(false)}}><Captions size={15}/> Hide captions</button><button className="quick" onClick={()=>{setScript('Your amazing story starts here. Add your narration and make it cinematic.');setCaptions(true)}}><Sparkles size={15}/> Insert sample script</button></section><section className="card tip"><Sparkles size={19}/><h3>Creator tip</h3><p>Use Arrange as a story for cinematic motion and connecting transitions. Mark tracks as Narration vs Music so captions sync and music ducks under voice.</p></section><section className="card summary"><h3>Project summary</h3><p>Images <b>{photos.length}</b></p><p>Audio tracks <b>{audioClips.length}</b></p><p>Captions <b>{captions?'On':'Off'}</b></p><p>Watermark <b>{(watermarkText||watermarkFile)?'Added':'Off'}</b></p><p>CTA effects <b>{socialEffects.length}</b></p><p>Duration <b>{total.toFixed(0)} sec</b></p></section></aside></div><div className="status">{status}</div></main>
 {savePopup?.open&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="save-popup-title" onClick={()=>setSavePopup(null)}>
  <div className="modal-card" onClick={e=>e.stopPropagation()}>
   <div className="modal-icon">✓</div>
   <h2 id="save-popup-title">Project saved</h2>
   <p><b>{savePopup.name}</b> is stored privately in this browser on this device.</p>
   <p className="modal-note">You can reopen it anytime from <b>My projects</b>. Clearing browser data will remove local projects — export a video for a permanent copy.</p>
   <div className="modal-actions">
    <button className="secondary" onClick={()=>{setSavePopup(null);setShowProjects(true);void refreshSavedProjects()}}>View projects</button>
    <button className="primary" onClick={()=>setSavePopup(null)}>OK</button>
   </div>
  </div>
 </div>}
 {confirmDialog&&<div className="modal-backdrop" role="dialog" aria-modal="true" onClick={()=>setConfirmDialog(null)}>
  <div className="modal-card" onClick={e=>e.stopPropagation()}>
   <div className="modal-icon modal-icon-warn">!</div>
   <h2>{confirmDialog.title}</h2>
   <p>{confirmDialog.message}</p>
   <div className="modal-actions">
    <button className="secondary" onClick={()=>setConfirmDialog(null)}>Cancel</button>
    <button className="primary danger-btn" onClick={()=>{const fn=confirmDialog.onConfirm;setConfirmDialog(null);fn()}}>Delete / Confirm</button>
   </div>
  </div>
 </div>}
<footer><b>FRAMEFLOW STUDIO</b><span>Browser-based editor · Media stays local unless you request cloud transcription</span></footer></div>
}
function Heading({n,title,desc}:{n:string,title:string,desc:string}){return <div className="heading"><span>{n}</span><div><h2>{title}</h2><p>{desc}</p></div></div>}
