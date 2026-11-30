import { beforeEach, describe, expect, it, vi } from 'vitest';
const h=vi.hoisted(()=>({
  slots:[] as any[], cursor:0, calls:[] as any[], fail:false,
  data:undefined as any, queries:[] as any[],
}));
vi.mock('react',async original=>{
  const real=await original<typeof import('react')>();
  return {...real,
    useState:(value:any)=>{const i=h.cursor++;if(!(i in h.slots))h.slots[i]=typeof value==='function'?value():value;
      return [h.slots[i],(next:any)=>{h.slots[i]=typeof next==='function'?next(h.slots[i]):next;}];},
    useRef:(value:any)=>{const i=h.cursor++;return h.slots[i]??(h.slots[i]={current:value});},
  };
});
vi.mock('./ui',()=>({Alert:'Alert',Button:'Button',TextField:'Input'}));
vi.mock('@/lib/api/fleet-payments',()=>({
  useFleetPaymentsQuery:(args:any)=>{h.queries.push(args);return {currentData:h.data,refetch:vi.fn()};},
  useFleetContractsQuery:()=>({currentData:{items:[]}}),
  useDecideFleetPaymentMutation:()=>[(dto:any)=>({unwrap:async()=>{h.calls.push(dto);if(h.fail)throw {data:{message:'Réseau indisponible'}};}})],
}));
import { Receipts } from './fleet-payments';
const nodes=(tree:any):any[]=>tree==null||typeof tree==='boolean'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const render=(canConfirm=true)=>{h.cursor=0;return nodes(Receipts({organizationId:'org',id:'assignment',canConfirm}));};
const button=(tree:any[],label:string)=>tree.find(n=>n.type==='Button'&&n.props.children===label);
beforeEach(()=>{
  h.slots=[];h.calls=[];h.queries=[];h.fail=false;
  h.data={assignment:{id:'assignment',plate:'TEST',terms:'Conditions test'},confirmedMinor:'0',declaredMinor:'500000',nextCursor:null,
    items:[{id:'payment',status:'DECLARED',amountMinor:'500000',paidOn:'2026-11-01',periodLabel:'Semaine test',reference:'Reçu test',decisionNote:null}]};
});
describe('owner external receipt decisions',()=>{
  it('asks for actual receipt confirmation before posting and locks double clicks',async()=>{
    button(render(),'Confirmer la réception').props.onClick();
    expect(h.calls).toHaveLength(0);
    const tree=render(), action=button(tree,'Oui, montant reçu');
    expect(tree.some(n=>typeof n==='string'&&n.includes('réellement reçu'))).toBe(true);
    await Promise.all([action.props.onClick(),action.props.onClick()]);
    expect(h.calls).toEqual([{organizationId:'org',id:'assignment',paymentId:'payment',confirm:true}]);
  });
  it('requires a refusal reason and keeps an uncertain decision available for retry',async()=>{
    button(render(),'Refuser').props.onClick();
    expect(button(render(),'Enregistrer le refus').props.disabled).toBe(true);
    render().find(n=>n.type==='Input').props.onChange({target:{value:'Référence non reçue'}});
    h.fail=true;await button(render(),'Enregistrer le refus').props.onClick();
    expect(render()).toContain('Réseau indisponible');
    h.fail=false;await button(render(),'Enregistrer le refus').props.onClick();
    expect(h.calls).toHaveLength(2);expect(h.calls[0]).toEqual(h.calls[1]);
  });
  it('never offers decisions to read-only members or for a stale different assignment',()=>{
    expect(button(render(false),'Confirmer la réception')).toBeUndefined();
    h.data.assignment.id='other';
    expect(button(render(),'Confirmer la réception')).toBeUndefined();
  });
  it('never labels a mere declaration as received and pages with its server cursor',()=>{
    const tree=render();
    expect(tree).toContain('À confirmer');expect(tree).not.toContain('Reçu');
    h.data.nextCursor='31';button(render(),'Versements précédents').props.onClick();render();
    expect(h.queries.at(-1)).toEqual({organizationId:'org',id:'assignment',before:'31'});
  });
});
