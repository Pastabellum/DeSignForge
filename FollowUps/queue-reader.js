// Runs in CoreBridge's page world. Report only assignment matches for
// currently rendered rows. Never serialize the underlying customer records.
(() => {
  'use strict';
  document.addEventListener('dsf-read-queue', event => {
    const table=event.target;
    if(table!==document.getElementById('tblQueue'))return;
    const user=document.getElementById('hdnCurrentUserId')?.value;
    if(!/^[1-9]\d*$/.test(user))return;
    const jq=window.jQuery;
    const registry=jq?.fn?.dataTable?.settings || jq?.fn?.dataTableSettings || [];
    const grid=Array.from(registry).find(s=>s.nTable===table);
    const norm=s=>String(s??'').replace(/<[^>]*>/g,'').replace(/[^a-z]/gi,'').toLowerCase();
    const index=grid?.aoColumns.findIndex(c=>[c.nTh?.textContent,c.sTitle,c.mDataProp].some(x=>norm(x)==='designerid')) ?? -1;
    const result={grid:!!grid,index,matches:[]};
    if(index>=0){
      const column=grid.aoColumns[index];
      const records=new Map(grid.aoData.filter(r=>r.nTr).map(r=>[r.nTr,r]));
      for(const row of table.querySelectorAll('tbody > tr')){
        const record=records.get(row);
        let value=record?._anHidden?.[index]?.textContent?.trim();
        if(!value && record){
          const data=record._aData;
          value=String(data?.[column.mDataProp??index]??'').replace(/<[^>]*>/g,'').trim();
        }
        result.matches.push(!value?'unknown':value===user?'mine':/^-?\d+$/.test(value)?'other':'unknown');
      }
    }
    table.setAttribute('data-dsf-scan',JSON.stringify(result));
  });
  document.dispatchEvent(new Event('dsf-reader-ready'));
})();
