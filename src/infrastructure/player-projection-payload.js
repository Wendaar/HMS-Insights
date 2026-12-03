// Transport-only deduplication. Many owned filter combinations select exactly
// the same facts. Send their immutable body once; PostgreSQL restores the exact
// original top-level scope for each existing cache row. No schema/read change.
export function packPlayerProjections(contexts){
 const templates=[],seen=new Map();const bindings=contexts.map(({key,projection})=>{const {scope,...body}=projection,signature=JSON.stringify(body);if(!seen.has(signature)){seen.set(signature,templates.length);templates.push(body);}return {key,template:seen.get(signature),...(scope!==undefined?{scope}:{})};});
 return {contexts:bindings,templates};
}
export const restoredProjectionSQL=(parameter,alias='c')=>`((${parameter}::jsonb->'templates'->((${alias}->>'template')::int)) || case when ${alias}?'scope' then jsonb_build_object('scope',${alias}->'scope') else '{}'::jsonb end)`;
