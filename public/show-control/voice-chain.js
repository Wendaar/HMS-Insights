export function voiceLevel(buffer){
  const windows=[],block=Math.max(1,Math.floor(buffer.sampleRate*.1));let peak=0;
  for(let c=0;c<buffer.numberOfChannels;c++){const data=buffer.getChannelData(c);for(let start=0;start<data.length;start+=block){let energy=0,count=0;for(let i=start;i<Math.min(start+block,data.length);i++){const x=Number.isFinite(data[i])?data[i]:0;peak=Math.max(peak,Math.abs(x));energy+=x*x;count++;}const rms=Math.sqrt(energy/Math.max(1,count));if(rms>.001)windows.push(rms);}}
  windows.sort((a,b)=>a-b);const rms=windows[Math.floor(windows.length*.75)]??0;
  return {peak,rms,gain:rms<.001?1:Math.min(2,Math.max(.25,.1/rms),peak>.001?.9/peak:2)};
}
export function voiceLimiterCurve(){const curve=new Float32Array(4096);for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=.85*Math.tanh(x/.85);}return curve;}

// Reuses one user-activated Web Audio context. Normalization is a bounded
// speech-window RMS estimate, not a claim of certified LUFS/true-peak mastering.
export class VoiceChain{
  constructor({AudioContextClass=globalThis.AudioContext??globalThis.webkitAudioContext}={}){this.AudioContextClass=AudioContextClass;}
  async unlock(){if(!this.AudioContextClass)throw new Error('Zpracování hlasitosti AI řeči není v prohlížeči dostupné. Použijte System Announcer.');this.context??=new this.AudioContextClass();if(this.context.state==='suspended')await this.context.resume();}
  async create(blob,{normalize=true}={}){
    await this.unlock();const ctx=this.context,buffer=await ctx.decodeAudioData(await blob.arrayBuffer()),level=voiceLevel(buffer);
    const normalization=ctx.createGain(),compressor=ctx.createDynamicsCompressor(),gain=ctx.createGain(),limiter=ctx.createWaveShaper();
    normalization.gain.value=normalize?level.gain:1;
    compressor.threshold.value=-18;compressor.knee.value=6;compressor.ratio.value=3;compressor.attack.value=.005;compressor.release.value=.12;
    limiter.curve=voiceLimiterCurve();limiter.oversample='4x';normalization.connect(compressor).connect(gain).connect(limiter).connect(ctx.destination);
    let source=null,offset=0,started=0,disposed=false,volume=1;
    const track={paused:true,onended:null,onerror:null,loop:false,level,
      async play(){if(disposed)return;await ctx.resume();if(disposed||!track.paused)return;source=ctx.createBufferSource();source.buffer=buffer;source.connect(normalization);started=ctx.currentTime;track.paused=false;const own=source;source.onended=()=>{if(source!==own||track.paused)return;source=null;offset=buffer.duration;track.paused=true;track.onended?.();};source.start(0,Math.min(offset,buffer.duration));},
      pause(){if(track.paused)return;offset=Math.min(buffer.duration,offset+ctx.currentTime-started);track.paused=true;if(source){source.onended=null;source.stop();source.disconnect();source=null;}},
      removeAttribute(){track.pause();disposed=true;normalization.disconnect();compressor.disconnect();gain.disconnect();limiter.disconnect();},load(){},
      get volume(){return volume;},set volume(value){volume=Math.max(0,Math.min(2,Number(value)||0));gain.gain.setTargetAtTime(volume,ctx.currentTime,.015);}
    };return track;
  }
}
