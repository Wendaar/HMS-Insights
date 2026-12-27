import {spokenText,speechParts,defaultPronunciations} from './speech.js';
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

// Every action owns a generation, including asynchronous media lookups/play().
export class ShowAudio{
  constructor({synth=globalThis.speechSynthesis,AudioClass=globalThis.Audio,Utterance=globalThis.SpeechSynthesisUtterance,onChange=()=>{}}={}){
    Object.assign(this,{synth,AudioClass,Utterance,onChange});
    this.tracks={};this.volume=.65;this.effectVolume=.65;this.voiceVolume=1;this.duck=.12;this.duckEnabled=false;
    this.rate=1.15;this.pitch=1;this.pauseMs=100;this.language='cs';this.pronunciations=defaultPronunciations;
    this.serial=0;this.speaking=false;this.paused=false;this.activeId=null;
  }
  levels(){for(const [channel,t] of Object.entries(this.tracks))t.audio.volume=clamp((channel==='bed'?this.volume:this.effectVolume)*(t.gain??1)*(channel==='bed'&&this.speaking?this.duck:1),0,1);}
  begin(preserveBed=false){this.cancel(preserveBed);return this.serial;}
  async play(source,channel,options={}){
    const serial=this.begin();this.activeId=options.id??null;
    await this.startTrack(source,channel,options,serial);if(serial===this.serial)this.onChange();
  }
  async startTrack(source,channel,{loop=false,label='',gain=1,onDone}={},serial=this.serial){
    if(serial!==this.serial)return;
    this.stopTrack(channel);
    const ownsUrl=source instanceof Blob,url=ownsUrl?URL.createObjectURL(source):source;
    const audio=new this.AudioClass(url),track={audio,url,label,ownsUrl,gain,onDone};this.tracks[channel]=track;
    audio.loop=loop;this.levels();this.onChange();
    const settle=message=>{if(this.tracks[channel]!==track)return;this.stopTrack(channel);if(message)this.onChange(message);if(!this.speaking&&!Object.keys(this.tracks).length)this.activeId=null;this.onChange();};
    audio.onended=()=>settle();audio.onerror=()=>settle('Zvuk nelze přehrát. Chybějící efekt bude přeskočen.');
    try{
      await audio.play();
      if(this.tracks[channel]!==track||this.paused)audio.pause();
    }catch(error){if(serial!==this.serial||this.tracks[channel]!==track)return;settle('Zvuk se nepodařilo spustit.');if(!onDone)throw error;}
  }
  stopTrack(channel){const t=this.tracks[channel];if(!t)return;delete this.tracks[channel];t.audio.onended=null;t.audio.onerror=null;t.audio.pause();t.audio.removeAttribute('src');t.audio.load();if(t.ownsUrl)URL.revokeObjectURL(t.url);t.onDone?.();this.onChange();}
  cancel(preserveBed=false){
    this.serial++;clearTimeout(this.pauseTimer);this.pendingPart=null;this.paused=false;
    const done=this.finish;this.finish=null;this.utterance=null;this.activeId=null;this.speaking=false;
    this.synth?.cancel();for(const c of Object.keys(this.tracks))if(!preserveBed||c!=='bed')this.stopTrack(c);
    this.levels();done?.('New');this.onChange();
  }
  speak(text,voice,done=()=>{},style={}){return this.sequence([{text,...style}],voice,done);}
  sequence(steps,voice,done=()=>{},{resolveSlot=async()=>null,id=null}={}){
    const serial=this.begin(this.duckEnabled);
    if(!this.synth||!this.Utterance)throw new Error('Prohlížeč nepodporuje hlasatele.');
    this.synth.resume?.();this.finish=done;this.speaking=true;this.activeId=id;this.levels();this.onChange();
    const finish=status=>{if(serial!==this.serial)return;this.serial++;this.finish=null;this.utterance=null;this.speaking=false;this.activeId=null;this.levels();done(status);this.onChange();};
    let index=0;
    const next=()=>{
      if(serial!==this.serial)return;if(this.paused){this.pendingPart=next;return;}this.pendingPart=null;
      if(index>=steps.length){finish('Done');return;}
      const step=steps[index++];
      if(step.slot){
        Promise.resolve().then(()=>resolveSlot(step.slot)).then(asset=>{
          if(serial!==this.serial)return;
          if(!asset||asset.missing||!(asset.blob??asset.url)){next();return;}
          const start=()=>{if(serial!==this.serial)return;this.startTrack(asset.blob??asset.url,'effect',{gain:asset.binding?.volume??1,label:step.slot,onDone:next},serial).catch(()=>next());};
          if(this.paused)this.pendingPart=start;else start();
        }).catch(()=>{if(serial===this.serial){this.onChange('Efekt není dostupný, hlášení pokračuje.');next();}});
        return;
      }
      if(step.pauseMs!==undefined){this.pauseTimer=setTimeout(next,clamp(step.pauseMs,0,2000));return;}
      this.speechStep(step,voice,serial,next,finish);
    };
    next();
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
