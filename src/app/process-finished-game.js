import { analyzeHmsResponses } from "./analyze.js";
import { fetchFinishedGameResponses } from "../hms/client.js";
import { persistAnalysisPostgres } from "../infrastructure/postgres-repository.js";
import { isGameId } from "../domain/game-summary.js";

export async function processFinishedGame(gameId, options = {}) {
  if (!isGameId(gameId)) throw new Error("Neplatné gameId.");
  const fetchResponses = options.fetchResponses ?? fetchFinishedGameResponses;
  const persist = options.persist ?? persistAnalysisPostgres;
  const responses = await fetchResponses(gameId, options);
  const [gameDetail, gameEvents, lineup, publicMetadata] = responses.length >= 3
    ? responses
    : [null, responses[0], responses[1]];
  const analysis = analyzeHmsResponses(gameEvents, lineup, gameDetail, publicMetadata);
  if (analysis.game.gameId.toLowerCase() !== gameId.toLowerCase()) {
    throw new Error("HMS API vrátilo jiný zápas, než požadoval webhook.");
  }
  if (options.expectedOrganizationId
    && analysis.game.organizationId.toLowerCase() !== options.expectedOrganizationId.toLowerCase()) {
    throw new Error("HMS API vrátilo zápas jiné organizace, než oznámil webhook.");
  }
  await persist(analysis, options);
  // Optional additive Player Intelligence migration. Canonical import succeeds
  // even when a bounded post-commit drain fails; durable generations stay dirty.
  if(!options.persist&&options.refreshPlayers!==false){
    try{const {playerRepository}=await import('../infrastructure/player-intelligence-repository.js');await playerRepository(options).drain(analysis.game.organizationId,{limit:50});}
    catch{/* No public/legacy import error or sensitive DB diagnostic exposure. */}
  }
  return {
    gameId: analysis.game.gameId,
    score: `${analysis.game.homeScore}:${analysis.game.awayScore}`,
    priklepy: analysis.priklepy.length,
    events: Object.fromEntries(["goal", "penalty", "save"].map((type) => [type,
      analysis.game.eventSnapshot.events.filter((event) => event.type === type).length,
    ])),
  };
}
