/**
 * Optional, transactional column layout. The renderer supplies measurements
 * (same units for width/height), not character counts. Never edit tree data.
 * Major higher-level starts are optimized without merges first. Local follow-up
 * transactions reflow only a bounded window, preserving protected breaks,
 * all IDs/order, and the same columns outside that window.
 */
export const paginationSeparator = " | ";
export const maximumColumnGap = 0.15;
export function permittedColumnGap(previous?:PaginationRow,next?:PaginationRow):number {
  if(!previous||!next)return maximumColumnGap;
  // This is a return to a higher level, not a descent to a child.
  const ascent=Math.max(0,previous.depth-next.depth);
  const itemToHeading=!previous.heading&&next.heading&&next.depth<=previous.depth?1:0;
  return Math.min(.30,maximumColumnGap+(ascent+itemToHeading)*.05);
}
export type PaginationRow = {
  id: string;
  parent: string | null;
  depth: number;
  level: string;
  leaf: boolean;
  heading: boolean;
  height: number;
  width: number;
  available: number;
  mergeable: boolean;
};
export type PaginationLine = { rows: PaginationRow[]; height: number; width: number };
export type PaginationPlan = { columns: PaginationLine[][]; changed: boolean };
const height = (lines: readonly PaginationLine[]) => lines.reduce((n, row) => n + row.height, 0);
const rowsOf = (lines: readonly PaginationLine[]) => lines.flatMap(line => line.rows);
const near = 0.001;
const single = (row: PaginationRow): PaginationLine => ({ rows: [row], height: row.height, width: row.width });
const common = (a: PaginationRow, b: PaginationRow) => a.mergeable && b.mergeable &&
  a.leaf && b.leaf && a.parent === b.parent && a.depth === b.depth && a.level === b.level &&
  a.available === b.available;

type PaginationGroup={start:number;end:number;depth:number};
function contiguousSubtreeEnds(rows:readonly PaginationRow[]) {
  const ends = new Array<number>(rows.length);
  const stack: number[] = [];
  for (let i=0;i<rows.length;i++) {
    while (stack.length && rows[stack.at(-1)!].id !== rows[i].parent) ends[stack.pop()!] = i;
    stack.push(i);
  }
  while (stack.length) ends[stack.pop()!] = rows.length;
  return ends;
}
function groupsFor(rows: readonly PaginationRow[]) {
  // Contiguous subtrees only: sorted/filtered representations may not have
  // a contiguous subtree; do not treat unrelated nodes as siblings.
  const groups:PaginationGroup[] = [];
  const childPositions = new Map<string | null, number[]>();
  rows.forEach((row, i) => {
    const list = childPositions.get(row.parent) ?? [];
    list.push(i); childPositions.set(row.parent, list);
  });
  const ends = contiguousSubtreeEnds(rows);
  // A group contains the parent heading and its contiguous subtree. Sibling
  // leaves also form groups when their common parent's subtree cannot fit.
  rows.forEach((row, i) => {
    if (ends[i] > i + 1) groups.push({ start: i, end: ends[i], depth: row.depth });
  });
  for (const positions of childPositions.values()) {
    let first = -1, last = -1;
    const flush = () => {
      if (first >= 0 && last > first) groups.push({ start: first, end: last + 1, depth: rows[first].depth });
      first = last = -1;
    };
    for (const i of positions) {
      if (!rows[i].leaf) { flush(); continue; }
      if (last >= 0 && (i !== last + 1 || rows[i].level !== rows[last].level)) flush();
      if (first < 0) first = i;
      last = i;
    }
    flush();
  }
  return groups.sort((a, b) => a.depth - b.depth || a.start - b.start || b.end - a.end);
}

/** Greedy pairs first, then recursively extend to triples, etc. Existing
 * column boundaries are never crossed. An earlier pair may be extended
 * only when that still fits one line. Stop as soon as the requested height
 * is recovered; there is no indiscriminate text compression. */
function compact(lines: readonly PaginationLine[], deficit: number, separatorWidth: number, sameGroup: (a:PaginationRow,b:PaginationRow)=>boolean) {
  let result = [...lines];
  let saved = 0;
  function pass(arity: number) {
    if (saved + near >= deficit || arity > 12) return;
    let advanced = false;
    for (let i = 0; i < result.length && saved + near < deficit; i++) {
      const first = result[i];
      if (!first.rows[0].mergeable || first.rows.length >= arity) continue;
      let j = i + 1, count = first.rows.length;
      while (j < result.length && count < arity && common(first.rows[0], result[j].rows[0]) && sameGroup(first.rows[0], result[j].rows[0])) {
        count += result[j].rows.length; j++;
      }
      if (count !== arity) continue;
      const candidates = result.slice(i, j);
      const all = rowsOf(candidates);
      if (!all.every(r => common(all[0], r) && sameGroup(all[0], r))) continue;
      const width = all.reduce((n, r) => n + r.width, 0) + separatorWidth * (all.length - 1);
      const newHeight = Math.max(...all.map(r => r.height));
      if (width > all[0].available + near || height(candidates) <= newHeight) continue;
      saved += height(candidates) - newHeight;
      result.splice(i, j - i, { rows: all, height: newHeight, width });
      advanced = true;
    }
    // A triple may be formed even when no new pair was possible on this
    // pass; the finite cap bounds work for pathological imported documents.
    if (saved + near < deficit && (advanced || result.some(line => line.rows.length < arity + 1))) pass(arity + 1);
  }
  pass(2);
  return saved + near >= deficit ? result : undefined;
}

type Transition={index:number;depth:number;ascent:number;score:number;pagePreferred:boolean;branchColumns:number};
function transitionValue(t:Transition,phase:number) {
  const importance=t.score*(1+4/(t.depth+1));
  // A branch that fits one column can use either one. A branch needing
  // several columns gets a much stronger reward for starting on the first
  // column of a page (rather than continuously spilling into the next page).
  return importance*(t.pagePreferred?(phase===0?2.45+Math.min(.8,(t.branchColumns-2)*.2):.85):1);
}
/**
 * Compare whole-column placements before considering any merge. This is
 * particularly important when a user's saved expression is already a
 * complete line: a new major branch still deserves a genuine page/column
 * break even when an adjacent column is full.
 *
 * The bounded dynamic program respects existing aligned major starts,
 * preserves the exact row order, and accepts only a higher-scoring set of
 * major boundaries. It never allows a newly large gap: a larger-than-budget
 * gap is permitted only for an identical original column.
 */
function optimizeUnmergedBoundaries(
  rows:readonly PaginationRow[],original:PaginationLine[][],transitions:readonly Transition[],groups:readonly PaginationGroup[],
  capacity:number,firstCapacity:number,columnsPerPage:number,priorityDepth:number
):PaginationLine[][]|undefined {
  const major=new Map(transitions.filter(t=>t.score>=5&&t.depth<=priorityDepth).map(t=>[t.index,t]));
  const focus=new Map([...major].filter(([,t])=>t.depth===priorityDepth));
  if(!focus.size)return;
  const n=rows.length,p=columnsPerPage;
  const sums=[0];
  for(const row of rows)sums.push(sums.at(-1)!+row.height);
  const oldPairs=new Set<string>(),oldBreaks=new Set<number>(),required=new Map<number,boolean>();
  let oldScore=0,offset=0;
  const oldOwners=new Int32Array(n);
  for(let c=0;c<original.length;c++){
    const start=offset;offset+=rowsOf(original[c]).length;
    oldOwners.fill(c,start,offset);
    oldPairs.add(start+":"+offset);
    if(start>0){
      oldBreaks.add(start);
      const t=major.get(start);
      if(t){required.set(start,t.pagePreferred&&c%p===0);if(focus.has(start))oldScore+=transitionValue(t,c%p);}
    }
  }
  // A small higher-level branch that already fits entirely in one
  // column is a protected unit. For newly considered levels, penalize
  // (rather than prohibit) splits when a clean start is possible.
  const blockDiff=new Int32Array(n+1),penaltyDiff=new Float64Array(n+1);
  for(const g of groups){
    if(g.depth>priorityDepth||g.end<=g.start+1||sums[g.end]-sums[g.start]>capacity+near)continue;
    if(g.depth<priorityDepth&&oldOwners[g.start]===oldOwners[g.end-1]){
      blockDiff[g.start+1]++;blockDiff[g.end]--;
    }else{
      const penalty=5/(g.depth+1);
      penaltyDiff[g.start+1]+=penalty;penaltyDiff[g.end]-=penalty;
    }
  }
  const splitBlocked=new Int32Array(n+1),splitPenalty=new Float64Array(n+1);
  for(let i=1;i<=n;i++){splitBlocked[i]=splitBlocked[i-1]+blockDiff[i];splitPenalty[i]=splitPenalty[i-1]+penaltyDiff[i];}
  const nextAnchor=new Int32Array(n+1);let anchor=n;
  for(let i=n-1;i>=0;i--){nextAnchor[i]=anchor;if(required.has(i))anchor=i;}
  const states=(n+1)*p;
  const best=new Float64Array(states);best.fill(-Infinity);best[0]=0;
  const back=new Int32Array(states);back.fill(-1);
  const count=new Int32Array(states);
  const value=(i:number,phase:number)=>i*p+phase;
  for(let i=0;i<n;i++){
    for(let phase=0;phase<p;phase++){
      const state=value(i,phase);
      if(!Number.isFinite(best[state]))continue;
      const cap=i===0?firstCapacity:capacity;
      const nextPhase=(phase+1)%p;
      for(let j=i+1;j<=nextAnchor[i];j++){
        const used=sums[j]-sums[i];
        if(used>cap+near)break;
        const isOld=oldPairs.has(i+":"+j);
        if(j<n){
          if(required.get(j)===true&&nextPhase!==0)continue;
          if(splitBlocked[j]>0&&!isOld)continue;
          if(rows[j-1].heading&&(rows[j].parent===rows[j-1].id||rows[j].depth>rows[j-1].depth)&&!isOld)continue;
        }
        const gap=Math.max(0,(cap-used)/cap);
        const t=major.get(j);
        if(j<n&&gap>permittedColumnGap(rows[j-1],rows[j])+near&&!isOld){
          // A major chapter may leave part of the final column open to
          // start on a fresh page, but the page as a whole must remain
          // substantially filled. Never skip an entire column.
          if(!t?.pagePreferred||nextPhase!==0||p===1||gap>.45+near)continue;
          let pageCap=cap,pageEmpty=cap-used,current=state;
          for(let k=1;k<p;k++){
            const prior=back[current];if(prior<0)break;
            const start=Math.floor(prior/p),finish=Math.floor(current/p);
            const c=start===0?firstCapacity:capacity;
            pageCap+=c;pageEmpty+=Math.max(0,c-(sums[finish]-sums[start]));current=prior;
          }
          if(pageEmpty/pageCap>.25+near)continue;
        }
        const reward=t&&focus.has(j)?transitionValue(t,nextPhase):0;
        // A major hierarchy transition outweighs a tiny spacing difference,
        // but extra empty area and unnecessary reflow still incur a cost.
        const candidate=best[state]+reward-(j===n?0:gap*8+splitPenalty[j])-.5+(isOld ? .6 : 0)+(oldBreaks.has(j) ? .25 : 0);
        const target=value(j,nextPhase);
        if(candidate>best[target]+near||(Math.abs(candidate-best[target])<=near&&count[state]+1<count[target])){
          best[target]=candidate;back[target]=state;count[target]=count[state]+1;
        }
      }
    }
  }
  let end=value(n,0);
  for(let phase=1;phase<p;phase++)if(best[value(n,phase)]>best[end])end=value(n,phase);
  if(!Number.isFinite(best[end]))return;
  const result:PaginationLine[][]=[];let state=end;
  while(state!==0){
    const from=back[state];if(from<0)return;
    const start=Math.floor(from/p),finish=Math.floor(state/p);
    result.unshift(rows.slice(start,finish).map(single));state=from;
  }
  let score=0;offset=0;
  for(let c=0;c<result.length;c++){
    if(c>0){const t=focus.get(offset);if(t)score+=transitionValue(t,c%p);}
    offset+=result[c].length;
  }
  if(score<=oldScore+near)return;
  if(offset!==rows.length)return;
  return result;
}

export function planDocumentColumns(rows: readonly PaginationRow[], capacity: number, separatorWidth: number, firstCapacity = capacity, initialColumnSizes?:readonly number[], columnsPerPage=1): PaginationPlan | undefined {
  if (!Number.isInteger(columnsPerPage)||columnsPerPage<1||columnsPerPage>4||!rows.length || !Number.isFinite(capacity) || capacity <= 0 ||
      !Number.isFinite(firstCapacity) || firstCapacity <= 0 || firstCapacity > capacity ||
      !Number.isFinite(separatorWidth) || separatorWidth <= 0 || rows.length > 12000 ||
      rows.some(r => !Number.isFinite(r.height) || r.height <= 0 || r.height > capacity ||
        !Number.isFinite(r.width) || r.width < 0 || !Number.isFinite(r.available) || r.available <= 0)) return;
  const cap = (index: number) => index === 0 ? firstCapacity : capacity;
  const columns: PaginationLine[][] = [[]];
  if(initialColumnSizes){
    if(!initialColumnSizes.length||initialColumnSizes.some(n=>!Number.isInteger(n)||n<=0)||initialColumnSizes.reduce((a,b)=>a+b,0)!==rows.length)return;
    columns.length=0;
    let offset=0;
    for(const n of initialColumnSizes){const column=rows.slice(offset,offset+n).map(single);if(height(column)>cap(columns.length)+near)return;columns.push(column);offset+=n;}
  }
  let used = 0;
  // Match heading keep-with-next semantics, so a heading does not become a
  // lone orphan at the baseline break. Chains of headings are kept together.
  const keepSize = new Array<number>(rows.length);
  for (let i = rows.length - 1; i >= 0; i--)
    keepSize[i] = rows[i].height + (rows[i].heading && i + 1 < rows.length ? keepSize[i + 1] : 0);
  for (let i = 0; !initialColumnSizes && i < rows.length; i++) {
    const row = rows[i];
    const current = columns.length - 1;
    const needed = keepSize[i] <= capacity ? keepSize[i] : row.height;
    if (used + needed > cap(current) + near && columns[current].length) {
      columns.push([]); used = 0;
    }
    if (row.height > cap(columns.length - 1) + near) return;
    columns.at(-1)!.push(single(row)); used += row.height;
  }

  const position = new Map(rows.map((r, i) => [r.id, i]));
  const groups = groupsFor(rows);
  const owners = new Map<string, number>();
  const indexColumns = (a: number, b: number) => {
    for(let i = a; i <= b; i++) for (const line of columns[i]) for (const r of line.rows) owners.set(r.id, i);
  };
  indexColumns(0, columns.length - 1);
  let changed = false;
  const locked: typeof groups = [];
  const spans = (g: typeof groups[number]) =>
    [owners.get(rows[g.start].id)!, owners.get(rows[g.end - 1].id)!] as const;
  const gapOk = (old: readonly PaginationLine[], next: readonly PaginationLine[], i: number, following:readonly PaginationLine[]|undefined, pageAllowance=false) => {
    if (height(next) > cap(i) + near) return false;
    if (!next.length) return !following?.length;
    return !following?.length || cap(i) - height(next) <= Math.max(cap(i)*(pageAllowance ? .45 : permittedColumnGap(next.at(-1)?.rows.at(-1),following[0]?.rows[0])), old.length?cap(i) - height(old):0) + near;
  };
  // The reference documents start long high-level subjects (another room
  // or a new main vocabulary topic) on a fresh page more often than short
  // subcategories. Measured height, not just the number of nodes, decides
  // whether the new branch is large.
  const sums=[0];
  for(const row of rows)sums.push(sums.at(-1)!+row.height);
  const groupExtent=new Map<number,number>();
  for(const g of groups)groupExtent.set(g.start,Math.max(groupExtent.get(g.start)??0,sums[g.end]-sums[g.start]));
  const transitions:Transition[]=[];
  for(let i=1;i<rows.length;i++){
    const previous=rows[i-1],next=rows[i],ascent=Math.max(0,previous.depth-next.depth);
    const branchHeight=groupExtent.get(i)??next.height;
    const branchColumns=Math.max(1,Math.ceil((branchHeight-near)/capacity));
    const bigBranch=next.heading&&branchColumns>1&&next.depth<=previous.depth;
    if(next.parent===previous.id || (ascent===0 && (!next.heading||next.depth>previous.depth||previous.heading&&!bigBranch)))continue;
    // A return to a higher level is strong; item -> category is more
    // important than category -> category at a small difference. Large
    // branch size adds priority independently of how many levels were left.
    const score=ascent*2+(!previous.heading&&next.heading?2:0)+(next.heading?1:0)+(bigBranch?2+Math.min(3,branchColumns-1):0);
    if(score<2)continue;
    transitions.push({index:i,depth:next.depth,ascent,score,pagePreferred:bigBranch,branchColumns});
  }
  transitions.sort((x,y)=>x.depth-y.depth||y.score-x.score||x.index-y.index);
  // Optimize significant starts with native line breaks first. This makes
  // the no-merge option useful even when almost every original column was
  // completely filled. All later transactions re-check the new layout.
  // Highest levels first: a convenient break before a low-level list
  // must not prevent a new room or main subject from starting cleanly.
  // Eight bounded passes are enough to cover the meaningful heading
  // depths of both renderers, with the local pass below for deeper trees.
  const priorities=[...new Set(transitions.filter(t=>t.score>=5).map(t=>t.depth))].slice(0,8);
  for(const depth of priorities){
    const unmerged=optimizeUnmergedBoundaries(rows,columns,transitions,groups,capacity,firstCapacity,columnsPerPage,depth);
    if(unmerged){
      columns.splice(0,columns.length,...unmerged);
      indexColumns(0,columns.length-1);changed=true;
    }
  }
  const protectedTransitions=new Map<number,number>();
  const quality=(index:number,col:number,firstId:string|undefined)=>{
    if(firstId!==rows[index].id)return 0;
    return col%columnsPerPage===0?2:1;
  };
  const existingQuality=(index:number)=>{
    const col=owners.get(rows[index].id)!;
    return quality(index,col,columns[col]?.[0]?.rows[0]?.id);
  };
  // Keep already aligned major starts even before we visit neighboring
  // candidates; they should not be sacrificed to a weaker transition.
  for(const t of transitions){
    const q=existingQuality(t.index);
    if(q>0&&(t.pagePreferred||t.score>=5))protectedTransitions.set(t.index,q);
  }
  // Atomic transaction over a bounded contiguous window. A pair is the
  // usual case; a few adjacent columns can be reflowed together when a
  // higher-level boundary matters and merging is disabled. Outside the
  // window every column keeps the exact same rows and position.
  function commitWindow(start:number,end:number,partitions:PaginationLine[][],extraPrior:readonly typeof groups[number][]=[],finalRefinement=false,cohesion?:{index:number;end:number;depth:number},balanceRelaxation?:ReadonlySet<number>,priorityDepth?:number) {
    const old=columns.slice(start,end+1);
    const isLast=end===columns.length-1;
    if(!partitions.length||(!finalRefinement&&partitions.some(p=>!p.length))||(!isLast&&partitions.length!==old.length))return false;
    if(finalRefinement){
      const projected=[...columns.slice(0,start),...partitions,...columns.slice(end+1)];
      if(Math.ceil(projected.length/columnsPerPage)>Math.ceil(columns.length/columnsPerPage))return false;
      // A page break may leave its previous page's remaining columns
      // unused, but never create a completely blank page or an internal
      // hole. No empty Paragraph/LI is inserted by any renderer.
      if(projected.some((col,i)=>!col.length&&(i%columnsPerPage===0||i===projected.length-1||
        (i+1)%columnsPerPage!==0&&projected[i+1]?.length)))return false;
    }
    const oldIds=rowsOf(old.flat()).map(row=>row.id);
    const newIds=rowsOf(partitions.flat()).map(row=>row.id);
    if(oldIds.length!==newIds.length||oldIds.some((id,i)=>id!==newIds[i]))return false;
    const atColumn=(col:number)=>col>=start&&col<start+partitions.length?partitions[col-start]:columns[col];
    for(let i=0;i<partitions.length;i++){
      const col=start+i,following=partitions[i+1]??columns[end+1];
      const nextIdx=following?.length?position.get(following[0].rows[0].id):undefined;
      const t=nextIdx===undefined?undefined:transitions.find(t=>t.index===nextIdx);
      let pageAllowance=false;
      if(columnsPerPage>1&&(col+1)%columnsPerPage===0&&t?.pagePreferred){
        let pageCapacity=0,pageEmpty=0;
        for(let ci=col-columnsPerPage+1;ci<=col;ci++){
          const content=atColumn(ci);if(!content?.length){pageEmpty=Infinity;break;}
          pageCapacity+=cap(ci);pageEmpty+=Math.max(0,cap(ci)-height(content));
        }
        pageAllowance=pageCapacity>0&&pageEmpty/pageCapacity<=.25+near;
      }
      if(finalRefinement){
        // Phases 5 and 6 have a fixed page budget instead of a gap budget.
        // Leave unused space via real column/page breaks, never extra rows.
        if(height(partitions[i])>cap(col)+near)return false;
        const nextContent=partitions.slice(i+1).find(p=>p.length)??columns.slice(end+1).find(p=>p.length);
        if(nextContent?.length&&partitions[i].at(-1)?.rows.at(-1)?.heading)return false;
      }else{
        if(!gapOk(old[i]??[],partitions[i],col,following,pageAllowance))return false;
        if(following?.length&&partitions[i].at(-1)?.rows.at(-1)?.heading)return false;
      }
    }
    const candidateOwners=new Map<string,number>();
    for(let i=0;i<partitions.length;i++)for(const r of rowsOf(partitions[i]))candidateOwners.set(r.id,start+i);
    const get=(index:number)=>candidateOwners.get(rows[index].id)??owners.get(rows[index].id)!;
    for(const prior of [...locked,...extraPrior]){
      if(priorityDepth!==undefined&&prior.depth>priorityDepth)continue;
      const [p,q]=spans(prior);
      if(finalRefinement){
        // A formerly intact page remains intact. More columns within the
        // same number of pages are expressly allowed in these final passes.
        if(Math.floor(get(prior.end-1)/columnsPerPage)-Math.floor(get(prior.start)/columnsPerPage)>
          Math.floor(q/columnsPerPage)-Math.floor(p/columnsPerPage))return false;
      }else if(get(prior.end-1)-get(prior.start)>q-p)return false;
    }
    const relaxed:number[]=[];
    for(const [index,minimum] of protectedTransitions){
      const col=get(index), first=col>=start&&col<start+partitions.length?partitions[col-start][0]?.rows[0]?.id:columns[col]?.[0]?.rows[0]?.id;
      if(quality(index,col,first)<minimum){
        // A whole higher-level branch that demonstrably fits one page
        // takes precedence over discretionary starts of its own descendants.
        // Never relax an ancestor, a sibling, or a boundary outside it.
        if(cohesion&&index>cohesion.index&&index<cohesion.end&&rows[index].depth>cohesion.depth) relaxed.push(index);
        else if(finalRefinement&&priorityDepth!==undefined&&rows[index].depth>priorityDepth) relaxed.push(index);
        else if(finalRefinement&&minimum===1&&balanceRelaxation?.has(index)) relaxed.push(index);
        else return false;
      }
    }
    columns.splice(start,old.length,...partitions);
    indexColumns(start,start+partitions.length-1);
    for(const index of relaxed){
      const q=existingQuality(index);
      if(q>0)protectedTransitions.set(index,q);
      else protectedTransitions.delete(index);
    }
    changed=true;
    return true;
  }
  function commitPair(a:number,l:PaginationLine[],r:PaginationLine[],extraPrior:readonly typeof groups[number][]=[]) {
    return commitWindow(a,Math.min(a+1,columns.length-1),r.length?[l,r]:[l],extraPrior);
  }
  // Reflow whole existing lines (never change their content here). If the
  // end of the document is reached, extra columns are permitted only when
  // all intervening columns are adequately filled.
  function pack(lines:readonly PaginationLine[],start:number,maxColumns:number):PaginationLine[][]|undefined {
    const packed:PaginationLine[][]=[[]];
    let used=0;
    for(let i=0;i<lines.length;i++){
      const line=lines[i],col=start+packed.length-1;
      let need=line.height;
      if(line.rows.at(-1)?.heading&&i+1<lines.length)need+=lines[i+1].height;
      if(need>cap(col))need=line.height;
      if(used+need>cap(col)+near&&packed.at(-1)!.length){packed.push([]);used=0;}
      if(packed.length>maxColumns||line.height>cap(start+packed.length-1)+near)return;
      packed.at(-1)!.push(line);used+=line.height;
    }
    return packed;
  }
  // First protect the beginnings of large/higher branches, even when the
  // group already fits inside its current column. This is intentionally
  // different from the sibling-cohesion pass below. Prefer a page boundary
  // for a large ascension; when that would skip a full column, use an
  // adjacent column instead (never leave a giant empty hole).
  for(const transition of transitions){
    const {index,depth,score,pagePreferred}=transition;
    let q=existingQuality(index);
    if(q>0){protectedTransitions.set(index,q);continue;}
    const a=owners.get(rows[index].id)!;
    const b=a+1,left=columns[a],right=columns[b]??[];
    const at=left.findIndex(line=>line.rows.some(row=>row.id===rows[index].id));
    if(at<=0||left[at].rows[0].id!==rows[index].id)continue;
    const prefix=left.slice(0,at),suffix=left.slice(at);
    const allowance=permittedColumnGap(prefix.at(-1)?.rows.at(-1),suffix[0].rows[0]);
    // Weak same-level item-to-category transitions should not open a new
    // column except near its end; large upward jumps are more persistent.
    const limit=score<=3?Math.min(allowance,.12):allowance;
    const prior=groups.filter(g=>g.depth<depth && g.start<index && g.end>index);
    const fit=(first:PaginationLine[],second:PaginationLine[],target:number)=>{
      const payload=[...first,...second];
      const deficit=height(payload)-cap(target);
      if(deficit<=near)return payload;
      // Try short consecutive siblings anywhere in the affected payload,
      // including its upper portion, but never combine across the original
      // column break or change a prior protected category.
      const firstIds=new Set(rowsOf(first).map(r=>r.id));
      return compact(payload,deficit,separatorWidth,(x,y)=>firstIds.has(x.id)===firstIds.has(y.id));
    };
    const backwards=()=>{
      // A few lower-level entries at the top of this column can often be
      // absorbed by the preceding column. Try pairs throughout that
      // preceding column, rather than only its bottom few lines.
      if(a===0||height(prefix)>cap(a)*limit+near)return false;
      const previous=columns[a-1];
      if(height(previous)+height(prefix)<=cap(a-1)+near&&commitPair(a-1,[...previous,...prefix],suffix,prior))return true;
      // Try a little existing whitespace in earlier columns. This is
      // particularly useful when the user forbids merging expressions.
      for(let start=a-2;start>=Math.max(0,a-columnsPerPage*2-1);start--){
        const packed=pack([...columns.slice(start,a).flat(),...prefix],start,a-start);
        if(packed&&packed.length===a-start&&commitWindow(start,a,[...packed,suffix],prior))return true;
      }
      const fitted=fit(previous,prefix,a-1);
      return !!fitted&&commitPair(a-1,fitted,suffix,prior);
    };
    const forwards=()=>{
      // Require meaningful occupancy of the original column. A weak
      // same-level transition cannot add a mostly empty last column.
      if(!right.length&&score<5)return false;
      const forwardLimit=pagePreferred&&columnsPerPage>1&&b%columnsPerPage===0 ? .45 : limit;
      if(cap(a)-height(prefix)>Math.max(cap(a)-height(left),cap(a)*forwardLimit)+near)return false;
      if(height(suffix)+height(right)<=cap(b)+near&&commitPair(a,prefix,[...suffix,...right],prior))return true;
      for(let end=b+1;end<=Math.min(columns.length-1,b+columnsPerPage*2);end++){
        const final=end===columns.length-1;
        const packed=pack([...suffix,...columns.slice(b,end+1).flat()],b,end-b+1+(final&&score>=5?1:0));
        if(packed&& (final||packed.length===end-b+1) &&commitWindow(a,end,[prefix,...packed],prior))return true;
      }
      // Only after natural reflow fails, try merging eligible existing
      // items within the adjacent pair. The user can disable merging.
      const next=fit(suffix,right,b);
      if(next&&commitPair(a,prefix,next,prior))return true;
      // A major transition can add a final column without displacing any
      // unrelated later page. Intermediate gaps are still checked.
      if(b===columns.length-1&&score>=5){
        const packed=pack([...suffix,...right],b,2);
        if(packed&&commitWindow(a,b,[prefix,...packed],prior))return true;
      }
      return false;
    };
    // A major ascent gets a page boundary if either adjacent boundary is a
    // page start. Otherwise use the nearest feasible column boundary and
    // do not skip an entire column just to start a new page.
    const forwardFirst=pagePreferred&&b%columnsPerPage===0&&a%columnsPerPage!==0;
    const accepted=forwardFirst?(forwards()||backwards()):(backwards()||forwards());
    if(accepted){
      q=existingQuality(index);
      if(q>0)protectedTransitions.set(index,pagePreferred?q:Math.min(q,1));
    }
  }
  // Recursive processing by hierarchy depth; all higher groups become locked
  // before the next level. No candidate can split a previously intact group,
  // or make a prior group span additional columns.
  function visit(from: number) {
    if (from >= groups.length) return;
    let end = from;
    while (end < groups.length && groups[end].depth === groups[from].depth) end++;
    for (const g of groups.slice(from, end)) {
      const [a, b] = spans(g);
      if (b !== a + 1) { locked.push(g); continue; }
      const left = columns[a], right = columns[b];
      const isIn = (r: PaginationRow) => position.get(r.id)! >= g.start && position.get(r.id)! < g.end;
      const at = left.findIndex(line => line.rows.some(isIn));
      const last = right.findIndex(line => !line.rows.some(isIn));
      const tailEnd = last === -1 ? right.length : last;
      if (at < 0 || tailEnd === 0) { locked.push(g); continue; }
      const prefix = left.slice(0, at), head = left.slice(at), tail = right.slice(0, tailEnd), suffix = right.slice(tailEnd);
      if (![...head,...tail].every(line => line.rows.every(isIn))) { locked.push(g); continue; }
      // Move a small prefix of this group to the beginning of the next
      // column only if its entire existing payload still fits there.
      let accepted = height(head) <= cap(a) * permittedColumnGap(prefix.at(-1)?.rows.at(-1),head[0]?.rows[0]) + near &&
        commitPair(a,prefix, [...head,...right]);
      // Otherwise recover room in the preceding column. Only its existing
      // contiguous leaf runs are candidates. The original break is a barrier.
      if (!accepted && height(tail) <= cap(b) * maximumColumnGap + near && (suffix.length || b === columns.length - 1)) {
        const deficit = height(left) + height(tail) - cap(a);
        if (deficit > near) {
          // Groups may already have compacted lines; preserve the boundary
          // between this group and its siblings during each recursive pass.
          const compressed = compact(left, deficit, separatorWidth, (x,y)=>isIn(x)===isIn(y));
          if (compressed && compressed.every(line => line.rows.every(isIn) || line.rows.every(row=>!isIn(row))))
            accepted = commitPair(a,[...compressed,...tail], suffix);
        } else accepted = commitPair(a,[...left,...tail], suffix);
      }
      locked.push(g);
    }
    // Avoid call stack overflow on maliciously deep imports.
    if (end < groups.length) visit(end);
  }
  // Imported depth is bounded for document layout; excessive depth is not
  // meaningfully representable in Word's nine levels.
  if (groups.some(g=>g.depth>100)) return { columns, changed:false };
  visit(0);

  // Final sibling separation: the earlier hierarchy/compaction passes
  // have already chosen the document's page budget. Repartition only
  // existing whole lines; no additional merges, row reordering or pages.
  // A sibling's complete contiguous subtree is its unit, not just its title.
  const ends=contiguousSubtreeEnds(rows);
  // A non-category item may also own children. Never introduce a new
  // parent/child split while adjusting sibling or page boundaries.
  function createsParentSplit(start:number,finish:number,parts:readonly PaginationLine[][]) {
    const oldBreaks=new Set(columns.slice(start,finish+1).map(c=>c[0]?.rows[0]?.id));
    return parts.some((part,i)=>{
      const first=part[0]?.rows[0],last=parts.slice(0,i).reverse().find(c=>c.length)?.at(-1)?.rows.at(-1);
      return i>0&&first&&last&&!oldBreaks.has(first.id)&&first.parent===last.id;
    });
  }
  // A local window is normally enough. Long branches can also be
  // repartitioned through their own end (and the rest of that same page)
  // without scanning every intermediate possible window.
  function refinementWindowEnds(anchor:number,branchEnd:number,bound:number,minimum=anchor) {
    const last=columns.length-1;
    const finishes=new Set<number>();
    for(let i=minimum;i<=Math.min(last,anchor+bound);i++)finishes.add(i);
    finishes.add(Math.min(last,branchEnd));
    finishes.add(Math.min(last,(Math.floor(branchEnd/columnsPerPage)+1)*columnsPerPage-1));
    return [...finishes].filter(i=>i>=minimum&&i<=last).sort((a,b)=>a-b);
  }
  const previousSibling=new Map<string|null,number>();
  const siblingStarts:{index:number;previous:number;end:number;depth:number}[]=[];
  for(let i=0;i<rows.length;i++){
    const r=rows[i],previous=previousSibling.get(r.parent);
    if(previous!==undefined && ends[previous]===i && rows[previous].depth===r.depth){
      // A sequence of tiny leaves is a list, not a series of chapters.
      // Consider real branches or individually substantial leaf blocks.
      const leftHeight=sums[i]-sums[previous],rightHeight=sums[ends[i]]-sums[i];
      if((ends[previous]>previous+1||leftHeight>=capacity*.5)&&(ends[i]>i+1||rightHeight>=capacity*.5))
        siblingStarts.push({index:i,previous,end:ends[i],depth:r.depth});
    }
    previousSibling.set(r.parent,i);
  }
  siblingStarts.sort((a,b)=>a.depth-b.depth||a.index-b.index);
  // Reserve every already separated sibling start before modifying one;
  // a local improvement cannot consume a clean boundary elsewhere.
  for(const {index} of siblingStarts){
    const q=existingQuality(index);
    if(q>0)protectedTransitions.set(index,Math.max(protectedTransitions.get(index)??0,q));
  }
  for(const candidate of siblingStarts){
    const pageLimit=Math.ceil(columns.length/columnsPerPage);
    const maximumColumns=pageLimit*columnsPerPage;
    const {index,end}=candidate;
    const a=owners.get(rows[index].id)!;
    const q=existingQuality(index);
    if(q>0){
      // A clean start must survive later (possibly nested) refinements.
      protectedTransitions.set(index,Math.max(protectedTransitions.get(index)??0,q));
      continue;
    }
    const at=columns[a].findIndex(line=>line.rows.some(r=>r.id===rows[index].id));
    // Do not tear apart a merged expression or a heading and its child.
    if(at<=0||columns[a][at].rows[0].id!==rows[index].id)continue;
    const left=columns[a].slice(0,at),right=columns[a].slice(at);
    if(left.at(-1)?.rows.at(-1)?.heading)continue;
    const nextOwnsSeveralColumns=sums[end]-sums[index]>capacity+near;
    const candidates:{start:number;finish:number;parts:PaginationLine[][];pageStart:boolean;movement:number}[]=[];
    const bound=columnsPerPage*2;
    // Search a bounded window around the shared column. Columns outside
    // it keep their exact positions; at the tail we may only use an
    // unused column on the *same* last page. No blank paragraph is created.
    for(let start=a;start>=Math.max(0,a-bound);start--){
      const before=[...columns.slice(start,a).flat(),...left];
      const l=pack(before,start,Math.min(maximumColumns-start,a-start+1));
      if(!l)continue;
      const split=start+l.length;
      for(const finish of refinementWindowEnds(a,owners.get(rows[end-1].id)!,bound)){
        const final=finish===columns.length-1;
        const limit=(final?maximumColumns:finish+1)-split;
        if(limit<=0)continue;
        const after=[...right,...columns.slice(a+1,finish+1).flat()];
        const r=pack(after,split,limit);
        if(!r)continue;
        const parts=[...l,...r];
        if(!final&&parts.length!==finish-start+1)continue;
        if(createsParentSplit(start,finish,parts))continue;
        if(Math.ceil((columns.length-(finish-start+1)+parts.length)/columnsPerPage)>pageLimit)continue;
        candidates.push({start,finish,parts,pageStart:split%columnsPerPage===0,movement:Math.abs(split-a)});
      }
    }
    candidates.sort((x,y)=>
      (nextOwnsSeveralColumns?Number(y.pageStart)-Number(x.pageStart):0) ||
      (x.finish-x.start)-(y.finish-y.start)||x.movement-y.movement||x.parts.length-y.parts.length);
    for(const c of candidates){
      if(commitWindow(c.start,c.finish,c.parts,[],true)){
        protectedTransitions.set(index,existingQuality(index));
        break;
      }
    }
  }
  // Last pass: a branch already spanning several columns should start at
  // the first column of the next page whenever its measured content fits
  // the same number of pages, while allowing unused space within that budget.
  if(columnsPerPage>1){
    const p=columnsPerPage;
    const branchStarts=rows.map((r,index)=>({index,depth:r.depth,end:ends[index]}))
      .filter(g=>g.end>g.index+1).sort((a,b)=>a.depth-b.depth||a.index-b.index);
    // Exact-column packing is useful when there is enough total preceding
    // content, but a greedy pack concentrates it in too few columns.
    // Prefer unchanged column starts and balanced gaps, but the final
    // passes may leave unused space rather than increase page count.
    function packExact(lines:readonly PaginationLine[],start:number,count:number,following?:PaginationLine[]):PaginationLine[][]|undefined {
      if(count<1||lines.length<count||lines.length>1500)return;
      const n=lines.length;
      const units=[0];for(const line of lines)units.push(units.at(-1)!+line.height);
      const oldBreaks=new Set(columns.slice(start,start+count).map(c=>c[0]?.rows[0]?.id));
      const scores=Array.from({length:count+1},()=>new Float64Array(n+1).fill(Infinity));
      const back=Array.from({length:count+1},()=>new Int32Array(n+1).fill(-1));
      scores[0][0]=0;
      for(let k=0;k<count;k++){
        const c=start+k;
        for(let i=k;i<=n-(count-k);i++){
          if(!Number.isFinite(scores[k][i]))continue;
          for(let j=i+1;j<=n-(count-k-1);j++){
            const used=units[j]-units[i];
            if(used>cap(c)+near)break;
            if(k===count-1&&j!==n)continue;
            const next=j<n?[lines[j]]:following;
            const first=next?.[0]?.rows[0],last=lines[j-1].rows.at(-1);
            if(first&&last?.heading)continue;
            if(first&&last&&first.parent===last.id&&!oldBreaks.has(first.id))continue;
            const gap=Math.max(0,cap(c)-used);
            const candidate=scores[k][i]+(gap/cap(c))**2+(first&&!oldBreaks.has(first.id) ? .04 : 0);
            if(candidate<scores[k+1][j]){
              scores[k+1][j]=candidate;back[k+1][j]=i;
            }
          }
        }
      }
      if(!Number.isFinite(scores[count][n]))return;
      const result:PaginationLine[][]=[];let end=n;
      for(let k=count;k>0;k--){const i=back[k][end];if(i<0)return;result.unshift(lines.slice(i,end));end=i;}
      return result;
    }
    for(const g of branchStarts){
      const a=owners.get(rows[g.index].id)!,b=owners.get(rows[g.end-1].id)!;
      // This is a true measured multi-column branch, and not necessarily
      // category-formatted. If already on a page boundary leave it alone.
      if(a%p===0||b<=a)continue;
      const target=a+p-a%p;
      const pageLimit=Math.ceil(columns.length/p),maximumColumns=pageLimit*p;
      if(target>=maximumColumns)continue;
      const oldBranchPages=Math.floor(b/p)-Math.floor(a/p)+1;
      const at=columns[a].findIndex(line=>line.rows.some(r=>r.id===rows[g.index].id));
      if(at<0||columns[a][at].rows[0].id!==rows[g.index].id)continue;
      const prefix=columns[a].slice(0,at),suffix=columns[a].slice(at);
      const bound=p*2;
      const candidates:{start:number;finish:number;parts:PaginationLine[][]}[]=[];
      for(let start=a;start>=Math.max(0,a-bound);start--){
        const before=[...columns.slice(start,a).flat(),...prefix];
        if(!before.length)continue;
        // Preserve the preceding columns whenever possible; a real page
        // break can skip unused columns at the end of the current page.
        const existing=[...columns.slice(start,a),...(prefix.length?[prefix]:[])];
        let l:PaginationLine[][]|undefined=existing;
        if(l.length>target-start||l.some((col,i)=>height(col)>cap(start+i)+near))l=packExact(before,start,target-start,[suffix[0]]);
        if(!l||!l.length||start+l.length-1<target-p)continue;
        l=[...l,...Array.from({length:target-start-l.length},()=>[] as PaginationLine[])];
        for(const finish of refinementWindowEnds(Math.max(a,target),b,bound,Math.max(a,target-1))){
          const final=finish===columns.length-1;
          const limit=(final?maximumColumns:finish+1)-target;
          if(limit<1)continue;
          const after=[...suffix,...columns.slice(a+1,finish+1).flat()];
          let r=pack(after,target,limit);
          if(!final&&r?.length!==limit)r=packExact(after,target,limit,columns[finish+1]);
          if(!r)continue;
          const parts=[...l,...r];
          if(!final&&parts.length!==finish-start+1||createsParentSplit(start,finish,parts))continue;
          if(Math.ceil((columns.length-(finish-start+1)+parts.length)/p)>pageLimit)continue;
          const lastId=rows[g.end-1].id;
          const localEnd=parts.findIndex(c=>c.some(line=>line.rows.some(row=>row.id===lastId)));
          const newEnd=localEnd>=0?start+localEnd:b;
          if(newEnd<target||Math.floor(newEnd/p)-Math.floor(target/p)+1>oldBranchPages)continue;
          candidates.push({start,finish,parts});
        }
      }
      candidates.sort((x,y)=>(x.finish-x.start)-(y.finish-y.start)||x.parts.length-y.parts.length);
      for(const c of candidates)if(commitWindow(c.start,c.finish,c.parts,[],true)){
        protectedTransitions.set(g.index,2);
        break;
      }
    }
    // A final PAGE cohesion check differs from a page-start preference:
    // a branch may fit completely on one page but still spill because a
    // lower-level subgroup was given a separate start by phases 5/6.
    // Repack that whole contiguous branch, in hierarchy order, and relax
    // only its own lower-level starts if this actually eliminates a page
    // split. Keep all existing merges, other groups' page spans, and the
    // document's established page budget. Do not rely on summed height
    // alone: whole lines and keep-with-child constraints must really fit.
    const cohesionOrder=[...branchStarts].sort((a,b)=>a.depth-b.depth||
      (sums[b.end]-sums[b.index])-(sums[a.end]-sums[a.index])||a.index-b.index);
    for(const g of cohesionOrder){
      const a=owners.get(rows[g.index].id)!,b=owners.get(rows[g.end-1].id)!;
      if(Math.floor(a/p)===Math.floor(b/p))continue;
      const isIn=(r:PaginationRow)=>{const i=position.get(r.id)!;return i>=g.index&&i<g.end;};
      const joined=columns.slice(a,b+1).flat();
      const from=joined.findIndex(line=>line.rows.some(isIn));
      const finish=joined.findLastIndex(line=>line.rows.some(isIn));
      if(from<0||finish<from)continue;
      const body=joined.slice(from,finish+1);
      if(!body.every(line=>line.rows.every(isIn))||height(body)>capacity*p+near)continue;
      const prefix=joined.slice(0,from),suffix=joined.slice(finish+1);
      const maximumColumns=Math.ceil(columns.length/p)*p;
      const targets=[Math.floor(a/p)*p,(Math.floor(a/p)+1)*p];
      let accepted=false;
      for(const target of targets){
        if(target>=maximumColumns||accepted)continue;
        // A greedy start-to-end packing establishes actual feasibility,
        // including unmergeable long lines. The exact branch may fit
        // fewer columns than it took in the original document.
        const branchLimit=Math.min(p,maximumColumns-target);
        const aloneCandidate=pack(body,target,branchLimit)??packExact(body,target,branchLimit);
        if(!aloneCandidate||aloneCandidate.length>p)continue;
        const alone:PaginationLine[][]=aloneCandidate;
        for(let start=Math.min(a,target);start>=Math.max(0,Math.min(a,target)-p*2)&&!accepted;start--){
          const preceding=[...columns.slice(start,a).flat(),...prefix];
          const slots=target-start;
          const beforeOptions:PaginationLine[][][]=[];
          if(slots===0){
            if(preceding.length)continue;
            beforeOptions.push([]);
          }else if(preceding.length){
            const existing=[...columns.slice(start,a),...(prefix.length?[prefix]:[])];
            const packed=pack(preceding,start,slots);
            const exact=packExact(preceding,start,slots,[body[0]]);
            for(const l of [existing,packed,exact]){
              if(!l||!l.length||l.length>slots||l.some((col,i)=>height(col)>cap(start+i)+near))continue;
              if(start+l.length-1<target-p)continue;
              beforeOptions.push([...l,...Array.from({length:slots-l.length},()=>[] as PaginationLine[])]);
            }
          }
          if(!beforeOptions.length)continue;
          for(const end of refinementWindowEnds(Math.max(b,target),b,p*2,b)){
            if(end<start||end>=columns.length)continue;
            const final=end===columns.length-1;
            const limit=(final?maximumColumns:end+1)-target;
            if(limit<1)continue;
            const following=[...suffix,...columns.slice(b+1,end+1).flat()];
            const payload=[...body,...following];
            const packed=pack(payload,target,limit);
            // The greedy partition can end immediately after a non-heading
            // parent. Try exact-column reflow too, even at the document tail,
            // so that retaining that parent's child never needlessly splits
            // an otherwise page-sized higher branch.
            const counts=final?[...new Set([packed?.length??limit,Math.min(limit,(packed?.length??limit)+1),limit])]:[limit];
            const separate=following.length?pack(following,target+alone.length,limit-alone.length):[];
            function* rightOptions():Generator<PaginationLine[][]|undefined>{
              yield packed;
              yield separate?[...alone,...separate]:undefined;
              for(const count of counts)yield packExact(payload,target,count,columns[end+1]);
            }
            choose: for(const right of rightOptions())for(const left of beforeOptions){
              if(!right||!right.length||(!final&&right.length!==limit))continue;
              const lastId=rows[g.end-1].id;
              const last=right.findIndex(c=>c.some(line=>line.rows.some(row=>row.id===lastId)));
              if(last<0||last>=p||right[0]?.[0]?.rows[0]?.id!==rows[g.index].id)continue;
              const parts=[...left,...right];
              if(createsParentSplit(start,end,parts))continue;
              if(commitWindow(start,end,parts,[],true,g)){
                protectedTransitions.set(g.index,2);
                accepted=true;
                break choose;
              }
            }
            if(accepted)break;
          }
        }
      }
    }
  }
  // Balance the EXISTING page columns last. Page boundaries, previous
  // merges, and protected page/higher-level starts are not negotiable.
  // First keep the highest fitting complete groups in a single column;
  // recurse to lower fitting groups when their ancestor cannot fit. Only
  // after maximizing that hierarchy do we minimize physical imbalance.
  if(columnsPerPage>1){
    const p=columnsPerPage;
    const groupsByPage=new Map<number,PaginationGroup[]>();
    for(const g of groups){
      const [a,b]=spans(g),page=Math.floor(a/p);
      // A group spanning fixed page boundaries cannot be rejoined here.
      // Its smaller, page-local descendants may still fit in one column.
      if(Math.floor(b/p)!==page)continue;
      const local=groupsByPage.get(page)??[];
      local.push(g);groupsByPage.set(page,local);
    }
    for(let start=0;start<columns.length;start+=p){
      const end=Math.min(columns.length-1,start+p-1);
      const old=columns.slice(start,end+1),lines=old.flat(),n=lines.length;
      // Bound the dynamic program, even for pathological imported documents.
      if(n<2||n>1500)continue;
      const units=[0];for(const line of lines)units.push(units.at(-1)!+line.height);
      const total=units[n]+(start===0?capacity-firstCapacity:0);
      const average=total/p;
      const disparity=(used:number,c:number)=>((capacity-cap(c)+used-average)/capacity)**2;
      const oldBreaks=new Set<number>();let offset=0;
      for(const col of old){offset+=col.length;if(offset>0&&offset<n)oldBreaks.add(offset);}
      const lineIndices=lines.map(line=>position.get(line.rows[0].id)!);
      const lineForRow=new Map<string,number>();
      lines.forEach((line,i)=>line.rows.forEach(row=>lineForRow.set(row.id,i)));
      const maxCapacity=Math.max(...Array.from({length:p},(_,i)=>cap(start+i)));
      const fitting=(groupsByPage.get(Math.floor(start/p))??[]).flatMap(g=>{
        const first=lineForRow.get(rows[g.start].id),last=lineForRow.get(rows[g.end-1].id);
        // Use the *existing measured lines*, including earlier merges.
        // A group with oversized measured content cannot be kept together,
        // so it does not compete with its smaller descendants.
        if(first===undefined||last===undefined||first===last||units[last+1]-units[first]>maxCapacity+near)return [];
        return [{first,last,depth:g.depth}];
      });
      // Encode the vector of split counts by hierarchy depth exactly.
      // The base exceeds the number of eligible groups, so no number of
      // lower-level splits can outweigh a single higher-level split.
      const depths=[...new Set(fitting.map(g=>g.depth))].sort((a,b)=>b-a);
      const weights=new Map<number,bigint>(),base=BigInt(fitting.length+1);
      let weight=BigInt(1);
      for(const depth of depths){weights.set(depth,weight);weight*=base;}
      // For a cut j, identify complete groups crossing it. Charge a group
      // only at its FIRST cut; a second cut in an already split group must
      // not count as another lost group. Start offsets and cumulative costs
      // support a cheap lookup inside the page-local DP.
      const crossing=Array.from({length:n+1},()=>[] as {first:number;weight:bigint}[]);
      for(const g of fitting){
        const value=weights.get(g.depth)!;
        for(let j=g.first+1;j<=g.last;j++)crossing[j].push({first:g.first,weight:value});
      }
      for(const list of crossing){
        list.sort((a,b)=>b.first-a.first);
        let accumulated=BigInt(0);
        for(const entry of list){accumulated+=entry.weight;entry.weight=accumulated;}
      }
      function groupPenalty(from:number,to:number){
        const list=crossing[to];let low=0,high=list.length;
        while(low<high){
          const mid=(low+high)>>>1;
          if(list[mid].first>=from)low=mid+1;else high=mid;
        }
        return low?list[low-1].weight:BigInt(0);
      }
      let baseHierarchy=BigInt(0),priorBreak=0;
      for(const cut of oldBreaks){baseHierarchy+=groupPenalty(priorBreak,cut);priorBreak=cut;}
      const required=new Set<number>(),relaxable=new Set<number>();
      const soft=new Float64Array(n+1);
      const pageDepth=lines.reduce((min,line)=>Math.min(min,...line.rows.map(r=>r.depth)),Infinity);
      for(let i=1;i<n;i++){
        const index=lineIndices[i],minimum=protectedTransitions.get(index);
        if(minimum===undefined)continue;
        // A lower-level column-only start may move to keep a higher group
        // intact or improve balance. A page start or a start at the highest
        // level on the page remains fixed.
        if(minimum===1&&rows[index].depth>pageDepth){
          relaxable.add(index);
          soft[i]=.10/(1+(rows[index].depth-pageDepth-1)*.5);
        }else required.add(i);
      }
      const softPrefix=[0];for(const cost of soft)softPrefix.push(softPrefix.at(-1)!+cost);
      // Do not skip any required boundary. Page starts themselves are fixed.
      const nextRequired=new Int32Array(n+1);let upcoming=n;
      for(let i=n-1;i>=0;i--){nextRequired[i]=upcoming;if(required.has(i))upcoming=i;}
      const legalBreak=(i:number)=>{
        if(i===n)return true;
        const previous=lines[i-1].rows.at(-1),next=lines[i].rows[0];
        return !previous?.heading&&(next.parent!==previous?.id||oldBreaks.has(i));
      };
      const baseHeights=Array.from({length:p},(_,i)=>height(old[i]??[]));
      const baseImbalance=baseHeights.reduce((sum,h,k)=>sum+disparity(h,start+k),0);
      // DP has at most four columns. Compare hierarchy (exact integer),
      // variance of physical bottom edges (including title height), then
      // discretionary lower-level starts and unchanged boundaries.
      const hierarchy=Array.from({length:p+1},()=>new Array<bigint|undefined>(n+1));
      const imbalances=Array.from({length:p+1},()=>new Float64Array(n+1).fill(Infinity));
      const scores=Array.from({length:p+1},()=>new Float64Array(n+1).fill(Infinity));
      const back=Array.from({length:p+1},()=>new Int32Array(n+1).fill(-1));
      hierarchy[0][0]=BigInt(0);imbalances[0][0]=scores[0][0]=0;
      const compare=(a:bigint,x:number,y:number,b:bigint|undefined,u:number,v:number)=>
        b===undefined||a<b||(a===b&&(x<u-1e-12||(Math.abs(x-u)<=1e-12&&y<v)));
      for(let k=0;k<p;k++){
        for(let i=k;i<n;i++){
          const current=hierarchy[k][i];if(current===undefined)continue;
          for(let j=i+1;j<=nextRequired[i];j++){
            const used=units[j]-units[i];
            if(used>cap(start+k)+near)break;
            if(!legalBreak(j))continue;
            const priority=current+groupPenalty(i,j);
            const imbalance=imbalances[k][i]+disparity(used,start+k);
            const score=scores[k][i]+(softPrefix[j]-softPrefix[i+1])+(j<n&&!oldBreaks.has(j) ? .0001 : 0);
            if(compare(priority,imbalance,score,hierarchy[k+1][j],imbalances[k+1][j],scores[k+1][j])){
              hierarchy[k+1][j]=priority;imbalances[k+1][j]=imbalance;scores[k+1][j]=score;back[k+1][j]=i;
            }
          }
        }
      }
      const candidates:{parts:PaginationLine[][];priority:bigint;score:number;imbalance:number}[]=[];
      for(let count=1;count<=Math.min(p,n);count++){
        const priority=hierarchy[count][n];if(priority===undefined)continue;
        const parts:PaginationLine[][]=[];let finish=n;
        for(let k=count;k>0;k--){
          const from=back[k][finish];if(from<0)break;
          parts.unshift(lines.slice(from,finish));finish=from;
        }
        if(finish!==0)continue;
        // An internal page has its full column slot count, even if some
        // tail slots are intentionally unused. Only the last page omits
        // its remaining empty slots. This cannot shift a later page.
        const empty=Array.from({length:p-count},()=>[] as PaginationLine[]);
        const all=[...parts,...empty];
        const imbalance=all.reduce((sum,col,k)=>sum+disparity(height(col),start+k),0);
        const score=scores[count][n];
        // Never sacrifice a fitting group for visual balance. Conversely
        // restoring a higher group may legitimately leave unequal columns.
        if(priority>baseHierarchy||(priority===baseHierarchy&&imbalance+near>=baseImbalance))continue;
        candidates.push({parts:end===columns.length-1?parts:all,priority,score,imbalance});
      }
      candidates.sort((a,b)=>a.priority===b.priority?a.imbalance-b.imbalance||a.score-b.score:a.priority<b.priority?-1:1);
      for(const candidate of candidates){
        if(createsParentSplit(start,end,candidate.parts))continue;
        if(commitWindow(start,end,candidate.parts,[],true,undefined,relaxable))break;
      }
    }
  }

  // Hierarchy arbitration after the existing pipeline. Its completed layout
  // is the fallback: a locally tidy lower group may block a more important
  // chapter start. Search alternative whole-line partitions across adjacent
  // pages, not just the two columns at the contested break. Keep the same
  // page/column budget and all existing merges, then accept only a strict
  // improvement in the higher start without weakening any peer/ancestor.
  if(columnsPerPage>1){
    const p=columnsPerPage;
    const relevant=new Map(transitions.map(t=>[t.index,t]));
    for(const g of siblingStarts){
      if(!relevant.has(g.index)&&rows[g.index].heading)
        relevant.set(g.index,{index:g.index,depth:g.depth,ascent:0,score:5,pagePreferred:sums[g.end]-sums[g.index]>capacity+near,branchColumns:Math.ceil((sums[g.end]-sums[g.index])/capacity)});
    }
    const ordered=[...relevant.values()].filter(t=>t.score>=5&&rows[t.index].heading)
      .sort((a,b)=>a.depth-b.depth||b.score-a.score||a.index-b.index);
    for(const target of ordered){
      const baselineQuality=existingQuality(target.index);
      const ideal=target.pagePreferred?2:1;
      if(baselineQuality>=ideal)continue;
      const owner=owners.get(rows[target.index].id)!;
      const page=Math.floor(owner/p)*p;
      // Search all legal cuts inside bounded, page-aligned windows.
      // Windows outside the affected area are left byte-for-byte unchanged.
      const options:{start:number;end:number;parts:PaginationLine[][];loss:bigint;imbalance:number;quality:number}[]=[];
      const maxDepth=Math.max(target.depth,...groups.map(g=>g.depth),...transitions.map(t=>t.depth));
      // Use the same weights across all candidate windows.
      const base=BigInt(16*(groups.length+relevant.size+columns.length)+1);
      const weights=new Map<number,bigint>();let weight=BigInt(1);
      for(let d=maxDepth;d>=target.depth;d--){weights.set(d,weight);weight*=base;}
      const w=(d:number)=>weights.get(d)??BigInt(1);
      const windows=new Map<string,[number,number]>();
      const branchEnd=owners.get(rows[ends[target.index]-1].id)!;
      for(let radius=1;radius<=2;radius++){
        const start=Math.max(0,page-radius*p);
        for(const end of [Math.min(columns.length-1,page+(radius+1)*p-1),
          Math.min(columns.length-1,(Math.floor(branchEnd/p)+1)*p-1)]){
          if(end-start<24)windows.set(start+":"+end,[start,end]);
        }
      }
      for(const [start,end] of windows.values()){
        const old=columns.slice(start,end+1),count=old.length;
        if(count<2||old.some(c=>!c.length))continue;
        const lines=old.flat(),n=lines.length;
        if(n>1500)continue;
        const lineForRow=new Map<string,number>(),units=[0];
        lines.forEach((line,i)=>{for(const r of line.rows)lineForRow.set(r.id,i);units.push(units.at(-1)!+line.height);});
        const cut=lineForRow.get(rows[target.index].id);
        if(cut===undefined||cut===0||lines[cut].rows[0].id!==rows[target.index].id)continue;
        const oldCuts=new Map<number,number>();let cursor=0;
        for(let k=0;k<count;k++){oldCuts.set(cursor,start+k);cursor+=old[k].length;}
        const localGroups=groups.filter(g=>lineForRow.has(rows[g.start].id)&&lineForRow.has(rows[g.end-1].id));
        const affectedGroups=groups.filter(g=>{const [a,b]=spans(g);return a<=end&&b>=start;});
        const blocked=new Uint8Array(n+1),penalties=new Array<bigint>(n+1).fill(BigInt(0));
        for(const g of localGroups){
          const first=lineForRow.get(rows[g.start].id)!,last=lineForRow.get(rows[g.end-1].id)!;
          if(first===last)continue;
          const [a,b]=spans(g);
          for(let j=first+1;j<=last;j++){
            if(g.depth<=target.depth&&a===b)blocked[j]=1;
            else if(g.depth>target.depth&&!oldCuts.has(j))penalties[j]+=w(g.depth);
          }
        }
        const required=new Map<number,number>();
        for(const [index,minimum] of protectedTransitions){
          if(rows[index].depth>target.depth)continue;
          const at=lineForRow.get(rows[index].id);
          if(at!==undefined&&at>0)required.set(at,minimum);
        }
        // Include all existing same/higher significant starts, even ones
        // which were never added to the earlier protected set.
        for(const t of relevant.values()){
          if(t.depth>target.depth)continue;
          const at=lineForRow.get(rows[t.index].id),q=existingQuality(t.index);
          if(at!==undefined&&at>0&&q>0)required.set(at,Math.max(required.get(at)??0,q));
        }
        const gapLimit=Math.max(.45,...old.map((col,i)=>i===count-1&&end===columns.length-1?0:1-height(col)/cap(start+i)));
        for(let desired=ideal;desired>baselineQuality;desired--){
          const starts=new Map(required);starts.set(cut,desired);
          const nextRequired=new Int32Array(n+1);let upcoming=n;
          for(let i=n-1;i>=0;i--){nextRequired[i]=upcoming;if(starts.has(i))upcoming=i;}
          const scores=Array.from({length:count+1},()=>new Array<bigint|undefined>(n+1));
          const balance=Array.from({length:count+1},()=>new Float64Array(n+1).fill(Infinity));
          const back=Array.from({length:count+1},()=>new Int32Array(n+1).fill(-1));
          scores[0][0]=BigInt(0);balance[0][0]=0;
          for(let k=0;k<count;k++){
            const c=start+k;
            for(let i=k;i<n;i++){
              const score=scores[k][i];if(score===undefined)continue;
              for(let j=i+1;j<=Math.min(nextRequired[i],n-(count-k-1));j++){
                const used=units[j]-units[i];if(used>cap(c)+near)break;
                if((j===n)!==(k===count-1))continue;
                if(j<n){
                  if(blocked[j]&&!oldCuts.has(j))continue;
                  const previous=lines[j-1].rows.at(-1),next=lines[j].rows[0];
                  if(previous?.heading||next.parent===previous?.id&&!oldCuts.has(j))continue;
                  if(starts.get(j)===2&&(c+1)%p!==0)continue;
                }
                const gap=1-used/cap(c);
                if((j<n||end!==columns.length-1)&&gap>gapLimit+near&&!oldCuts.has(j))continue;
                const index=j<n?position.get(lines[j].rows[0].id):undefined;
                const transition=index===undefined?undefined:relevant.get(index);
                const reward=transition&&transition.depth>target.depth?w(transition.depth)*BigInt(transition.pagePreferred&&(c+1)%p===0?2:1):BigInt(0);
                const nextScore=score+penalties[j]-reward;
                const nextBalance=balance[k][i]+gap*gap+(j<n&&!oldCuts.has(j)?.005:0);
                if(scores[k+1][j]===undefined||nextScore<scores[k+1][j]!||
                  nextScore===scores[k+1][j]&&nextBalance<balance[k+1][j]){
                  scores[k+1][j]=nextScore;balance[k+1][j]=nextBalance;back[k+1][j]=i;
                }
              }
            }
          }
          if(scores[count][n]===undefined)continue;
          const parts:PaginationLine[][]=[];let cursor=n;
          for(let k=count;k>0;k--){const i=back[k][cursor];if(i<0)break;parts.unshift(lines.slice(i,cursor));cursor=i;}
          if(cursor!==0||createsParentSplit(start,end,parts))continue;
          const candidateOwners=new Map<string,number>();
          parts.forEach((part,i)=>rowsOf(part).forEach(r=>candidateOwners.set(r.id,start+i)));
          const get=(i:number)=>candidateOwners.get(rows[i].id)??owners.get(rows[i].id)!;
          const first=(c:number)=>c>=start&&c<=end?parts[c-start][0]?.rows[0]?.id:columns[c]?.[0]?.rows[0]?.id;
          const newQuality=quality(target.index,get(target.index),first(get(target.index)));
          if(newQuality<=baselineQuality)continue;
          let safe=true,loss=BigInt(0);
          for(const g of affectedGroups){
            const [a,b]=spans(g),x=get(g.start),y=get(g.end-1);
            const columnsLost=(y-x)-(b-a),pagesLost=Math.floor(y/p)-Math.floor(x/p)-(Math.floor(b/p)-Math.floor(a/p));
            if(g.depth<=target.depth&&(pagesLost>0||a===b&&columnsLost>0)){safe=false;break;}
            if(g.depth>target.depth)loss+=w(g.depth)*BigInt(Math.max(0,columnsLost)+2*Math.max(0,pagesLost));
          }
          if(!safe)continue;
          for(const [index,minimum] of protectedTransitions){
            const q=quality(index,get(index),first(get(index)));
            if(q>=minimum)continue;
            if(rows[index].depth<=target.depth){safe=false;break;}
            loss+=w(rows[index].depth)*BigInt(minimum-q);
          }
          if(safe)for(const t of relevant.values()){
            if(protectedTransitions.has(t.index))continue;
            const before=existingQuality(t.index),after=quality(t.index,get(t.index),first(get(t.index)));
            if(after>=before)continue;
            if(t.depth<=target.depth){safe=false;break;}
            loss+=w(t.depth)*BigInt(before-after);
          }
          if(safe)options.push({start,end,parts,loss,imbalance:balance[count][n],quality:Math.min(newQuality,ideal)});
        }
      }
      options.sort((a,b)=>b.quality-a.quality||(a.loss<b.loss?-1:a.loss>b.loss?1:0)||a.imbalance-b.imbalance||a.end-a.start-(b.end-b.start));
      for(const option of options){
        if(commitWindow(option.start,option.end,option.parts,[],true,undefined,undefined,target.depth)){
          protectedTransitions.set(target.index,existingQuality(target.index));
          break;
        }
      }
    }
  }
  return { columns, changed };
}
