import {compileAnnouncerPlan} from './announcer.js';
import {spokenText,speechParts,defaultPronunciations} from './speech.js';
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

// Every action owns a generation, including asynchronous media lookups/play().
export class ShowAudio{
  constructor({synth=globalThis.speechSynthesis,AudioClass=globalThis.Audio,Utterance=globalThis.SpeechSynthesisUtterance,onChange=()=>{}}={}){
    Object.assign(this,{synth,AudioClass,Utterance,onChange});
    this.tracks={};this.volume=.65;this.effectVolume=.65;this.voiceVolume=1;this.duck=.12;this.duckEnabled=false;
    this.rate=1.15;this.pitch=1;this.pauseMs=100;this.language='cs';this.pronunciations=defaultPronunciations;
    this.announcer=null;this.voiceFactory=null;this.aiGain=1;this.preparing=false;this.lastError=null;this.onMetrics=()=>{};this.serial=0;this.speaking=false;this.paused=false;this.activeId=null;
  }
  levels(){for(const [channel,t] of Object.entries(this.tracks))t.audio.volume=clamp((channel==='voice'?this.voiceVolume*this.aiGain:channel==='bed'?this.volume:this.effectVolume)*(t.gain??1)*(channel==='bed'&&this.speaking?this.duck:1),0,channel==='voice'?2:1);}
  begin(preserveBed=false){this.cancel(preserveBed);this.abortController=new AbortController();return this.serial;}
  async play(source,channel,options={}){
    const serial=this.begin();this.activeId=options.id??null;
    await this.startTrack(source,channel,options,serial);if(serial===this.serial)this.onChange();
  }
  async startTrack(source,channel,{loop=false,label='',gain=1,onDone,onError,onStarted}={},serial=this.serial){
    if(serial!==this.serial)return;
    const signal=this.abortController?.signal;
    if(typeof source==='function'){this.preparing=true;this.onChange();source=await source(signal);if(serial!==this.serial)return;}
    this.stopTrack(channel);
    const webVoice=channel==='voice'&&this.voiceFactory,ownsUrl=!webVoice&&source instanceof Blob,url=ownsUrl?URL.createObjectURL(source):webVoice?null:source;
    const audio=webVoice?await this.voiceFactory(source):new this.AudioClass(url);if(serial!==this.serial){audio.pause();audio.removeAttribute('src');audio.load();if(ownsUrl)URL.revokeObjectURL(url);return;}
    const track={audio,url,label,ownsUrl,gain,onDone};this.tracks[channel]=track;
    audio.loop=loop;this.levels();this.onChange();
    const settle=message=>{if(this.tracks[channel]!==track)return;this.stopTrack(channel);if(message)this.onChange(message);if(!this.speaking&&!Object.keys(this.tracks).length)this.activeId=null;this.onChange();};
    audio.onended=()=>settle();audio.onerror=()=>{if(onError){if(this.tracks[channel]!==track)return;track.onDone=null;this.stopTrack(channel);onError(new Error('Hlasové audio nelze přehrát.'));}else settle('Zvuk nelze přehrát. Chybějící efekt bude přeskočen.');};
    const launch=async()=>{
      if(serial!==this.serial||this.tracks[channel]!==track)return;if(this.paused){this.pendingPart=launch;return;}
      try{await audio.play();if(this.tracks[channel]!==track||this.paused)audio.pause();else{this.preparing=false;onStarted?.();this.onChange();}}
      catch(error){if(serial!==this.serial||this.tracks[channel]!==track)return;if(onError){track.onDone=null;this.stopTrack(channel);onError(error);}else{settle('Zvuk se nepodařilo spustit.');if(!onDone)throw error;}}
    };await launch();
  }

  stopTrack(channel){const t=this.tracks[channel];if(!t)return;delete this.tracks[channel];t.audio.onended=null;t.audio.onerror=null;t.audio.pause();t.audio.removeAttribute('src');t.audio.load();if(t.ownsUrl)URL.revokeObjectURL(t.url);t.onDone?.();this.onChange();}
  cancel(preserveBed=false){
    this.serial++;this.abortController?.abort();this.abortController=null;this.preparing=false;this.lastError=null;clearTimeout(this.pauseTimer);this.pendingPart=null;this.paused=false;
    const done=this.finish;this.finish=null;this.utterance=null;this.activeId=null;this.speaking=false;
    this.synth?.cancel();for(const c of Object.keys(this.tracks))if(!preserveBed||c!=='bed')this.stopTrack(c);
    this.levels();done?.('New');this.onChange();
  }
  speak(text,voice,done=()=>{},style={}){return this.sequence([{text,...style}],voice,done);}
  sequence(steps,voice,done=()=>{},{resolveSlot=async()=>null,id=null}={}){
    const serial=this.begin(this.duckEnabled);
    const announcer=this.announcer,clickedAt=performance.now();this.firstSpeechMs=null;
    if(!announcer&&(!this.synth||!this.Utterance))throw new Error('Prohlížeč nepodporuje hlasatele.');
    this.synth?.resume?.();this.finish=done;this.speaking=true;this.activeId=id;this.levels();this.onChange();
    const finish=(status,error)=>{if(serial!==this.serial)return;this.serial++;this.abortController?.abort();this.abortController=null;this.preparing=false;this.finish=null;this.utterance=null;this.speaking=false;this.activeId=null;if(error)this.lastError={message:error.message,partial:this.firstSpeechMs!==null};this.levels();done(status);this.onChange(error?error.message+(this.firstSpeechMs!==null?' Část již mohla zaznít. Přepnutí hlasatele nic automaticky neopakuje.':''):undefined);};
    let index=0,sequenceSteps=steps;const prepared=new Map(),signal=this.abortController.signal;
    const loadVoice=i=>{if(!prepared.has(i)){const step=sequenceSteps[i];prepared.set(i,Promise.resolve().then(()=>announcer(step.text,step.delivery??'neutral',signal,step.prepared)).then(blob=>({blob}),error=>({error})));}return prepared.get(i);};
    const prefetch=()=>{if(serial!==this.serial)return;const nextIndex=sequenceSteps.findIndex((s,i)=>i>=index&&s.text!==undefined);if(nextIndex>=0)loadVoice(nextIndex);};
    const next=()=>{
      if(serial!==this.serial)return;if(this.paused){this.pendingPart=next;return;}this.pendingPart=null;
      if(index>=sequenceSteps.length){finish('Done');return;}
      const currentIndex=index,step=sequenceSteps[index++];
      if(announcer&&step.text!==undefined){
        this.preparing=true;this.onChange();loadVoice(currentIndex).then(result=>{
          if(serial!==this.serial)return;if(result.error){finish('New',result.error);return;}
          const start=()=>this.startTrack(result.blob,'voice',{label:'ElevenLabs Arena Announcer',onDone:next,onError:error=>finish('New',error),onStarted:()=>{if(this.firstSpeechMs===null){this.firstSpeechMs=Math.round(performance.now()-clickedAt);this.onMetrics({firstSpeechMs:this.firstSpeechMs});}prefetch();}},serial).catch(error=>{if(serial===this.serial)finish('New',error);});
          if(this.paused)this.pendingPart=start;else start();
        });return;
      }
      if(step.asset){this.startTrack(step.asset.load??step.asset.blob??step.asset.url,'effect',{gain:step.asset.binding?.volume??1,label:step.slot,onDone:next},serial).catch(()=>next());return;}
      if(step.slot){
        Promise.resolve().then(()=>resolveSlot(step.slot,signal)).then(asset=>{
          if(serial!==this.serial)return;
          if(!asset||asset.missing||!(asset.blob??asset.url)){next();return;}
          const start=()=>{if(serial!==this.serial)return;this.startTrack(asset.load??asset.blob??asset.url,'effect',{gain:asset.binding?.volume??1,label:step.slot,onDone:next},serial).catch(()=>next());};
          if(this.paused)this.pendingPart=start;else start();
        }).catch(()=>{if(serial===this.serial){this.onChange('Efekt není dostupný, hlášení pokračuje.');next();}});
        return;
      }
      if(step.pauseMs!==undefined){this.pauseTimer=setTimeout(next,clamp(step.pauseMs,0,2000));return;}
      this.speechStep(step,voice,serial,next,finish);
    };
    if(announcer){this.preparing=true;this.onChange();let unlocked;try{unlocked=this.unlockAI?.();}catch(error){finish('New',error);return;}Promise.resolve(unlocked).then(()=>compileAnnouncerPlan(steps,{resolveSlot,pronunciations:this.pronunciations,language:this.language,signal})).then(compiled=>{if(serial!==this.serial)return;sequenceSteps=compiled;next();}).catch(error=>{if(serial===this.serial)finish('New',error);});}
    else next();
  }
  speechStep(step,voice,serial,complete,finish){
    const parts=speechParts(spokenText(step.text??'',this.pronunciations,this.language));let index=0;
    const next=()=>{
      if(serial!==this.serial)return;if(this.paused){this.pendingPart=next;return;}this.pendingPart=null;
      if(index>=parts.length){complete();return;}
      const part=parts[index++],u=new this.Utterance(part);u.lang=this.language==='cs'?'cs-CZ':'en-US';u.voice=voice;
      u.volume=clamp(this.voiceVolume,0,1);u.rate=clamp(this.rate*(step.rate??1),.5,2);u.pitch=clamp(this.pitch*(step.pitch??1),0,2);this.utterance=u;
      u.onend=()=>{if(serial!==this.serial||this.utterance!==u)return;this.utterance=null;if(index>=parts.length)complete();else this.pauseTimer=setTimeout(next,this.pauseMs);};
      u.onerror=()=>{if(serial!==this.serial||this.utterance!==u)return;finish('New');this.onChange('Hlas se nepodařilo přehrát. Zkontrolujte český hlas.');};
      try{this.synth.speak(u);}catch{finish('New');this.onChange('Hlas se nepodařilo spustit.');}
    };next();
  }
  pause(){this.paused=true;this.synth?.pause();for(const t of Object.values(this.tracks))t.audio.pause();}
  async resume(){this.paused=false;this.synth?.resume();const tracks=Object.values(this.tracks),pending=this.pendingPart;this.pendingPart=null;pending?.();await Promise.all(tracks.filter(t=>Object.values(this.tracks).includes(t)).map(async t=>{await t.audio.play();if(!Object.values(this.tracks).includes(t))t.audio.pause();}));}
  stop(){this.cancel();}
}
