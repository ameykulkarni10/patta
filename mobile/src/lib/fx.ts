// A short cheer when a game ends
import { createAudioPlayer, AudioPlayer } from 'expo-audio';

let tada: AudioPlayer | null = null;
export function win(){
  try{
    if(!tada){ tada = createAudioPlayer(require('../../assets/tada.wav')); tada.volume = 0.7; }
    tada.seekTo(0).catch(() => {});
    tada.play();
  }catch(e){}
}
