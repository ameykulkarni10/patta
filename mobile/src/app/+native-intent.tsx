// Links opened from outside the app (https://patta.web01labs.com/app/#live=CODE, patta://watch/CODE, shared #g= scoreboards)
export function redirectSystemPath({ path }: { path: string; initial: boolean }){
  try{
    const live = /[#&?]live=([A-Za-z0-9]{6})/.exec(path) || /watch\/([A-Za-z0-9]{6})/.exec(path);
    if(live) return `/watch/${live[1].toUpperCase()}`;
    if(/^https?:\/\/patta\.web01labs\.com/.test(path) || /\/app\/?(#|$)/.test(path)) return '/';   // home reads #g= links itself
  }catch(e){}
  return path;
}
