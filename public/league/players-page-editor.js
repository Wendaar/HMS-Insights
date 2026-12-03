import {normalizePlayersPage} from '../widgets/definitions.js';
import {mountProfileEditor} from '../widgets/player-editor.js';
import {mountScopePicker} from '../widgets/scope-picker.js';
export function mountPlayersPageEditor(container,{org,lang,seasons,siteContext,loadScope,onChange}){
 let widget=normalizePlayersPage();
 function draw(){container.className='panel players-page-editor';container.innerHTML='<h3>Players / Hráči</h3><p class="muted">Stránku zapněte a umístěte v navigaci výše. Používá společný profil a zveřejněné hráče. Zde nastavte rozsah a viditelné moduly.</p><div data-page-profile-editor><div data-scope-picker></div></div>';const row=container.querySelector('[data-page-profile-editor]');mountProfileEditor(row,{widget,org:org(),lang:lang(),loadPlayers:async()=>({items:[]}),onChange,updateLink:()=>{}});for(const selector of ['[data-mode]','[data-player-search]','[data-role]'])row.querySelector(selector)?.closest('label')?.setAttribute('hidden','');for(const selector of ['[data-find]','[data-selected]','[data-players]'])row.querySelector(selector)?.setAttribute('hidden','');mountScopePicker(row.querySelector('[data-scope-picker]'),{widget,organizationName:org().toUpperCase(),site:siteContext(),seasons:seasons(),loadScope,onChange:()=>{draw();onChange();}});}
 return {set:value=>{widget=normalizePlayersPage(value??{});draw();},get:()=>normalizePlayersPage(widget),refresh:draw};
}
