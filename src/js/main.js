import "./patches/v21.js";
import { PlayerProfile } from "./progression/PlayerProfile.js";
import { Game } from "./core/Game.js";
import { UI } from "./ui/UI.js";
import { CONFIG } from "./config.js";
document.title=CONFIG.NAME;
try{
  const profile=new PlayerProfile();
  const game=new Game(profile);
  const ui=new UI(game);
  game.ui=ui;
  ui.home();
  if(profile.warning)game.toast(profile.warning);
  if(matchMedia("(pointer: coarse)").matches)game.toast(CONFIG.NAME+" foi desenvolvido para teclado e mouse.");
  if(new URLSearchParams(location.search).has("test"))window.__ZD=game;
  if(profile.hasCustomUser()){
    profile.syncFromCloud(profile.data.name).then(res=>{
      if(res?.updated&&!game.running&&!game._startingMatch){
        game.applySettings();
        ui.refreshActiveScreen?.();
        game.toast(`Progresso de ${profile.data.name} sincronizado da nuvem.`);
      }
    }).catch(()=>{});
  }
}catch(e){const box=document.querySelector("#ui"),h=document.createElement("h1"),p=document.createElement("p");h.textContent="Não foi possível iniciar "+CONFIG.NAME;p.textContent="Ative WebGL e a aceleração de hardware no navegador. Use um navegador atualizado com WebGL 2. Se estiver jogando pela pasta baixada, execute o servidor local indicado no README. Detalhes: "+e.message;box.replaceChildren(h,p);}
