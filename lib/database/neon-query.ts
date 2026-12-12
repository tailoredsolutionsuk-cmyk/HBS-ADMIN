/** Server transport for the existing PostgREST query builder. No SQL is accepted from HTTP clients. */
export type SqlStatement = { text: string; values: unknown[] };
export type CompiledRequest = { statement: SqlStatement; count?: SqlStatement; scalar?: boolean; setReturning?: boolean; representation: boolean; singular: boolean; method: string; offset: number };
const identifier = /^[a-z_][a-z0-9_]*$/i;
export const quoteIdentifier = (value: string) => {
  if (!identifier.test(value)) throw new Error('Unsupported database identifier');
  return `"${value}"`;
};

// Split PostgREST lists without splitting quoted commas or nested logic groups.
export function splitList(input: string): string[] {
  const parts: string[] = []; let start = 0, depth = 0, quoted = false, escaped = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (escaped) { escaped = false; continue; }
    if (c === '\\' && quoted) { escaped = true; continue; }
    if (c === '"') { quoted = !quoted; continue; }
    if (!quoted) {
      if (c === '(') depth++;
      if (c === ')') depth--;
      if (depth < 0) throw new Error('Invalid filter group');
      if (c === ',' && depth === 0) { parts.push(input.slice(start, i)); start = i + 1; }
    }
  }
  if (quoted || depth !== 0) throw new Error('Invalid filter list');
  parts.push(input.slice(start)); return parts;
}
const token = (input: string) => input.startsWith('"') && input.endsWith('"') ? JSON.parse(input) as string : input;
const numberOption = (value: string | null, fallback: number, max: number) => {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value) || Number(value) > max) throw new Error('Invalid result range');
  return Number(value);
};

export function compileRequest(url: URL, method: string, headers: Headers, body: unknown, allowedTables: ReadonlySet<string>, rpcNames: ReadonlySet<string>): CompiledRequest {
  const values: unknown[] = [];
  const bind = (value: unknown) => { values.push(value); return `$${values.length}`; };
  const params = url.searchParams;
  const parts = url.pathname.split('/').filter(Boolean);
  const name = parts.at(-1) || '';
  const singular = (headers.get('accept') || '').includes('application/vnd.pgrst.object+json');
  const prefer = headers.get('prefer') || '';
  const exact = prefer.includes('count=exact');
  const representation = ['GET','HEAD'].includes(method) || prefer.includes('return=representation');
  if (parts.at(-2) === 'rpc') {
    if (!rpcNames.has(name) || method !== 'POST') throw new Error('Unsupported database function');
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid function parameters');
    const args = Object.entries(body).map(([key, value]) => `${quoteIdentifier(key)} => ${bind(typeof value === 'object' && value !== null ? JSON.stringify(value) : value)}`);
    return { statement: { text: `select to_jsonb(public.${quoteIdentifier(name)}(${args.join(',')})) as data`, values }, scalar: true, setReturning: name==='builder_claim_job', representation: true, singular: false, method, offset: 0 };
  }
  if (!allowedTables.has(name)) throw new Error('Unknown CRM table');
  const table = `public.${quoteIdentifier(name)}`;
  const column = (key: string) => `t.${quoteIdentifier(key)}`;
  const selection = (params.get('select') || '*').split(',').map(field => {
    if (field === '*') return 't.*';
    const pair = field.split(':');
    if (pair.length === 1) return column(pair[0]);
    if (pair.length === 2) return `${column(pair[1])} as ${quoteIdentifier(pair[0])}`;
    throw new Error('Unsupported column selection');
  }).join(',');
  function filter(key: string, expression: string): string {
    if (key === 'or' || key === 'and' || key === 'not.or' || key === 'not.and') {
      if (!expression.startsWith('(') || !expression.endsWith(')')) throw new Error('Invalid logical filter');
      const clauses = splitList(expression.slice(1, -1)).map(item => {
        const nested = /^(not\.)?(or|and)(\(.*\))$/.exec(item);
        if (nested) return filter(`${nested[1] || ''}${nested[2]}`, nested[3]);
        const dot = item.indexOf('.'); if (dot < 1) throw new Error('Invalid logical term');
        return filter(item.slice(0, dot), item.slice(dot + 1));
      });
      if (!clauses.length) throw new Error('Empty logical filter');
      return `${key.startsWith('not.') ? 'not ' : ''}(${clauses.join(key.endsWith('or') ? ' or ' : ' and ')})`;
    }
    const col = column(key);
    const negated = expression.startsWith('not.');
    const raw = negated ? expression.slice(4) : expression;
    const dot = raw.indexOf('.'); if (dot < 1) throw new Error('Invalid filter operator');
    const op = raw.slice(0, dot), value = raw.slice(dot + 1);
    let result: string;
    const comparison: Record<string,string> = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };
    if (comparison[op]) result = `${col} ${comparison[op]} ${bind(token(value))}`;
    else if (op === 'is' && ['null','true','false','unknown'].includes(value)) result = `${col} is ${value}`;
    else if (op === 'in' && value.startsWith('(') && value.endsWith(')')) {
      const members = value.length > 2 ? splitList(value.slice(1, -1)).map(v=>bind(token(v))) : [];
      result = members.length ? `${col} in (${members.join(',')})` : 'false';
    } else if (op === 'ilike' || op === 'like') result = `${col} ${op} ${bind(token(value).replaceAll('*','%'))}`;
    else {
      const search = /^(fts|plfts|phfts|wfts)(?:\(([a-z_]+)\))?$/.exec(op);
      if (!search) throw new Error('Unsupported filter operator');
      const functions: Record<string,string> = { fts:'to_tsquery',plfts:'plainto_tsquery',phfts:'phraseto_tsquery',wfts:'websearch_to_tsquery' };
      result = `${col} @@ ${functions[search[1]]}(${bind(search[2] || 'english')}::regconfig,${bind(token(value))})`;
    }
    return negated ? `not (${result})` : result;
  }
  const modifiers = new Set(['select','order','limit','offset','on_conflict','columns']);
  const conditions: string[] = [];
  for (const [key,value] of params) if (!modifiers.has(key)) conditions.push(filter(key,value));
  const where = conditions.length ? ` where ${conditions.join(' and ')}` : '';
  const filterValues = [...values];
  const count = exact ? { text: `select count(*)::int as count from ${table} t${where}`, values: filterValues } : undefined;
  let offset = numberOption(params.get('offset'),0,1000000);
  let limit = numberOption(params.get('limit'),1000,10000);
  const range = headers.get('range');
  if (range) {
    const match = /^(\d+)-(\d*)$/.exec(range); if (!match) throw new Error('Invalid range header');
    offset = numberOption(match[1],0,1000000);
    if (match[2]) limit = numberOption(String(Number(match[2])-offset+1),1000,10000);
  }
  let text: string;
  if (method === 'GET' || method === 'HEAD') {
    const order = params.get('order') ? ' order by ' + params.get('order')!.split(',').map(entry=>{
      const [field,...options] = entry.split('.');
      if (options.some(v=>!['asc','desc','nullsfirst','nullslast'].includes(v))) throw new Error('Unsupported ordering');
      return `${column(field)} ${options.includes('desc')?'desc':'asc'}${options.includes('nullsfirst')?' nulls first':options.includes('nullslast')?' nulls last':''}`;
    }).join(',') : '';
    text = method === 'HEAD' ? (count?.text || `select count(*)::int as count from ${table} t${where}`) : `select ${selection} from ${table} t${where}${order} limit ${bind(limit)} offset ${bind(offset)}`;
  } else if (method === 'POST') {
    if (conditions.length) throw new Error('Insert filters are not supported');
    const rows = Array.isArray(body) ? body : [body];
    if (!rows.length || rows.some(row=>!row || typeof row!=='object' || Array.isArray(row))) throw new Error('Invalid insert records');
    const keys = Object.keys(rows[0] as Record<string,unknown>);
    if (!keys.length || rows.some(row=>Object.keys(row as object).sort().join(',')!==[...keys].sort().join(','))) throw new Error('Insert rows must have matching columns');
    const cols = keys.map(quoteIdentifier).join(',');
    text = `insert into ${table} as t (${cols}) select ${cols} from jsonb_populate_recordset(null::${table},${bind(JSON.stringify(rows))}::jsonb) where true`;
    if (prefer.includes('resolution=')) {
      const conflict = params.get('on_conflict'); if (!conflict) throw new Error('Upsert requires an explicit conflict key');
      const conflictKeys = conflict.split(',');
      text += ` on conflict (${conflictKeys.map(quoteIdentifier).join(',')}) `;
      const updates = keys.filter(k=>!conflictKeys.includes(k));
      text += prefer.includes('resolution=ignore-duplicates') || !updates.length ? 'do nothing' : `do update set ${updates.map(k=>`${quoteIdentifier(k)}=excluded.${quoteIdentifier(k)}`).join(',')}`;
    }
    text += ` returning ${selection}`;
  } else if (method === 'PATCH') {
    if (!conditions.length) throw new Error('Updates require a row filter');
    if (!body || typeof body!=='object' || Array.isArray(body) || !Object.keys(body).length) throw new Error('Invalid update record');
    text = `update ${table} t set ${Object.keys(body).map(k=>`${quoteIdentifier(k)}=r.${quoteIdentifier(k)}`).join(',')} from jsonb_populate_record(null::${table},${bind(JSON.stringify(body))}::jsonb) r${where} returning ${selection}`;
  } else if (method === 'DELETE') {
    if (!conditions.length) throw new Error('Deletes require a row filter');
    text = `delete from ${table} t${where} returning ${selection}`;
  } else throw new Error('Unsupported database method');
  return { statement: { text, values }, count, representation, singular, method, offset };
}

export function databaseResponse(plan: CompiledRequest, rows: Record<string,unknown>[], count?: number): Response {
  if (plan.scalar) return Response.json(plan.setReturning ? rows.map(r=>r.data) : rows.length === 1 ? rows[0].data : null);
  const total = count ?? rows.length;
  const headers: Record<string,string> = { 'content-range': `${plan.offset}-${Math.max(plan.offset,plan.offset+rows.length-1)}/${count===undefined?'*':total}`, 'cache-control':'no-store' };
  if (plan.method === 'HEAD' || !plan.representation) return new Response(null,{status:plan.method==='HEAD'?200:204,headers});
  if (plan.singular && rows.length!==1) return Response.json({code:'PGRST116',message:'Expected one record',details:`The result contains ${rows.length} rows`,hint:null},{status:406,headers});
  return Response.json(plan.singular ? rows[0] : rows,{status:plan.method==='POST'?201:200,headers});
}
