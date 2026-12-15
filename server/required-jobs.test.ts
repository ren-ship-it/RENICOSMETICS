import {describe,it,expect,vi,beforeEach} from 'vitest';
vi.mock('./db',async original=>({...await original<typeof import('./db')>(),getDb:vi.fn()}));
import {getDb} from './db';
import {runTokenPurge,runDataRetention} from './heartbeat';
beforeEach(()=>vi.mocked(getDb).mockReset());
describe('required cleanup jobs report failures honestly',()=>{
 it('rejects an unavailable database rather than reporting successful zero deletion',async()=>{vi.mocked(getDb).mockResolvedValue(null);await expect(runTokenPurge()).rejects.toThrow('unavailable');await expect(runDataRetention()).rejects.toThrow('unavailable');});
 it('surfaces a failed token deletion',async()=>{vi.mocked(getDb).mockResolvedValue({delete:()=>({where:()=>Promise.reject(new Error('offline'))})} as any);await expect(runTokenPurge()).rejects.toThrow('Token purge failed');});
 it('reports affected rows from the MySQL driver tuple',async()=>{vi.mocked(getDb).mockResolvedValue({delete:()=>({where:()=>Promise.resolve([{affectedRows:7},[]])})} as any);expect(await runTokenPurge()).toEqual({deleted:7});expect(await runDataRetention()).toEqual({analyticsDeleted:7,decisionLogDeleted:7});});
 it('does not report success after only part of the retention job succeeds',async()=>{const where=vi.fn().mockResolvedValueOnce([{affectedRows:1},[]]).mockRejectedValueOnce(new Error('analytics unavailable')).mockResolvedValueOnce([{affectedRows:2},[]]);vi.mocked(getDb).mockResolvedValue({delete:()=>({where})} as any);await expect(runDataRetention()).rejects.toThrow('partially failed');});
});
