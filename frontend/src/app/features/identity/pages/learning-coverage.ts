/** Explicit direct and individual-goal links only; never infer competence. */
export function mappedReferences(
 tasks: readonly {status:string;referenceCodes:readonly string[];goalIds:readonly string[]}[],
 goals: readonly {id:string;referenceCode:string|null}[]
): Set<string> {
 const byId=new Map(goals.map(g=>[g.id,g.referenceCode]));
 const result=new Set<string>();
 for(const task of tasks){
  if(task.status==='DRAFT')continue;
  for(const code of task.referenceCodes)result.add(code);
  for(const id of task.goalIds){const code=byId.get(id);if(code)result.add(code);}
 }
 return result;
}
