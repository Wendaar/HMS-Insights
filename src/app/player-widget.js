import {toolStore} from '../infrastructure/tool-instances.js';
import {portalStorageNamespace} from '../web/public-portal-handler.js';
import {normalizeWidget,normalizePlayersPage} from '../../public/widgets/definitions.js';
import {playerScope,dimensions} from '../domain/player-intelligence.js';
import {PlayerError,playerSecret} from './player-intelligence.js';
import {hasBearerSecret} from '../security/bearer-secret.js';
// Published instance is server authority. Query-string scope can only narrow it.
export async function resolvePlayerWidget(config,input,request,options={}){
 const {_widget:ignored,_directoryOnlyPublished:ignoredPolicy,_siteSeasonIds:ignoredSeasons,...clean}=input;input=clean;
 if(input.portalPage&&input.portalPage!=='players')throw new TypeError('Unknown portal page');
 if(!input.widgetInstanceId&&!input.portalPage)return input;
 if(input.widgetInstanceId&&!/^[a-z0-9_-]{1,80}$/i.test(input.widgetInstanceId))throw new TypeError('Invalid widget instance');
 const env=options.env??process.env,preview=input.preview==='1';
 if(preview&&!options.playerOwnerAuthorized&&!hasBearerSecret(request,playerSecret(config,env)))throw new PlayerError(401,'Preview access required.');
 const store=options.store??toolStore({env,tool:portalStorageNamespace(env)}),instance=await store.get(config.code,'main');
 const settings=preview?instance?.draft:instance?.published;
 if(input.portalPage&&input.widgetInstanceId)throw new TypeError('Ambiguous player source');
 const raw=input.portalPage?(settings?.sections?.includes('players')?normalizePlayersPage(settings.playersPage??{}):null):settings?.widgets?.find(w=>w.widgetInstanceId===input.widgetInstanceId&&w.widgetType==='player-profile'&&w.enabled!==false);
 if(!raw)throw new PlayerError(404,'Widget is not published.');
 const widget=normalizeWidget(raw),selected={...input};
 if(widget.playerSelection.mode==='fixed'){
  if(input.playerId&&input.playerId!==widget.playerSelection.playerId)throw new TypeError('Fixed player');selected.playerId=widget.playerSelection.playerId;
 }
 for(const key of dimensions)if(widget.scope[key]){
  if(input[key]&&input[key]!==widget.scope[key])throw new TypeError('Locked widget scope');selected[key]=widget.scope[key];
 }
 if(widget.scope.organisationId&&widget.scope.organisationId!==config.id.toLowerCase())throw new TypeError('Foreign organization');
 selected.range=selected.seasonId?'season':input.range??widget.range;
 if(selected.range==='season'&&!selected.seasonId)selected.seasonId=settings.defaultSeasonId;
 if(selected.seasonId&&!settings.seasonIds.includes(selected.seasonId))throw new TypeError('Unpublished season');
 if(selected.playerId)playerScope(selected);
 selected._widget=widget;selected._directoryOnlyPublished=Boolean(input.portalPage||widget.playerSelection.mode==='search');selected._siteSeasonIds=input.portalPage?settings.seasonIds:null;return selected;
}
