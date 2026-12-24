// node --conditions=react-server --test tests/source-age.server.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {loadFeedStatus} from '../lib/data-status.ts';

test('failed weekly pull leaves both snapshots old; recovery is per file',()=>{
  const root=process.cwd(),dir=mkdtempSync(root+'/.age-');
  try {
    process.chdir(dir); mkdirSync('data');
    const write=(name,stamp)=>writeFileSync(`data/property-${name}.json`,JSON.stringify({generated_at:stamp}));
    const old='2026-12-10T18:01:48Z', current='2026-12-24T10:30:52Z';
    const feeds=(time='2026-12-24T17:00:00Z')=>loadFeedStatus(new Date(time)).filter(f=>f.file.startsWith('data/property-'));
    write('values',old);write('trends',old);write('listings',current);
    assert.equal(feeds('2026-12-18T18:01:48Z')[0].state,'late');
    // Failed attempt: no promotion. Even a successful wrapper heartbeat cannot date a source.
    writeFileSync('data/cron-status.json',JSON.stringify({jobs:{wrapper:{last_success:current}}}));
    assert.deepEqual(feeds().map(f=>f.state),['late','ok','late']);
    assert.equal(feeds()[0].asOf,old);
    write('values',current);
    assert.deepEqual(feeds().map(f=>f.state),['ok','ok','late']);
    write('trends',current);
    assert.deepEqual(feeds().map(f=>f.state),['ok','ok','ok']);
    for(const bad of [null,42,'invalid','2026-02-30','2026-12-25T00:00:00Z']){
      write('values',bad); assert.equal(feeds()[0].state,'missing');
    }
  } finally {process.chdir(root);rmSync(dir,{recursive:true,force:true})}
});
