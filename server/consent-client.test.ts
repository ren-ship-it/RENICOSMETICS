import { it,expect,vi,afterEach } from "vitest";
vi.mock("../client/src/lib/trpcVanilla",()=>({trpcVanilla:{analytics:{recordConsent:{mutate:vi.fn(async()=>({ok:true}))}}}}));
import { getConsent } from "../client/src/lib/consent";
import { POLICY_VERSION } from "../shared/analytics/registry";
import { csvCell } from "../shared/csv";
afterEach(()=>vi.unstubAllGlobals());
it("does not reuse expired or superseded consent",()=>{let record={analytics:true,marketing:true,personalisation:true,version:"old",timestamp:Date.now()};vi.stubGlobal("window",{});vi.stubGlobal("localStorage",{getItem:()=>JSON.stringify(record)});expect(getConsent().analytics).toBe(false);record.version=POLICY_VERSION;expect(getConsent().analytics).toBe(true);record.timestamp=Date.now()-181*86400000;expect(getConsent().analytics).toBe(false);});
it("neutralises spreadsheet formulas while preserving CSV escaping",()=>{expect(csvCell("=1+1")).toBe('"\'=1+1"');expect(csvCell('a,"b"')).toBe('"a,""b"""');});
