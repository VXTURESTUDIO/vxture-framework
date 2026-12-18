import { CustomerProtocolError, type CommercialCachePort } from "./customer.js";

/** Product supplies its own Redis connection and credentials. Never a module singleton. */
export interface RedisEvalPort { eval(script: string, keys: readonly string[], args: readonly string[]): Promise<unknown> }
const READ_OR_RESERVE = `
local value = redis.call('GET', KEYS[1])
if value then return value end
redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2])
return ARGV[1]`;
const WRITE_IF_CURRENT = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
return 1`;
export function createRedisCommercialCache(port: RedisEvalPort): CommercialCachePort {
  const evaluate = port.eval.bind(port);
  return Object.freeze({
    async readOrReserve(key: string, marker: string, ttlSeconds: number): Promise<string> {
      if (!key || !marker.startsWith("loading:") || ttlSeconds !== 45) throw new CustomerProtocolError("invalid_input");
      const result = await evaluate(READ_OR_RESERVE, [key], [marker, String(ttlSeconds)]);
      if (typeof result !== "string") throw new CustomerProtocolError("invalid_response");
      return result;
    },
    async writeIfCurrent(key: string, marker: string, value: string): Promise<boolean> {
      const result = await evaluate(WRITE_IF_CURRENT, [key], [marker, value]);
      if (result !== 0 && result !== 1) throw new CustomerProtocolError("invalid_response");
      return result === 1;
    },
    async isCurrent(key: string, expected: string): Promise<boolean> {
      const result = await evaluate("if redis.call('GET',KEYS[1])==ARGV[1] then return 1 else return 0 end", [key], [expected]);
      if (result !== 0 && result !== 1) throw new CustomerProtocolError("invalid_response");
      return result === 1;
    },
    async deleteIfCurrent(key:string,expected:string):Promise<boolean>{
      const result=await evaluate("if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) else return 0 end",[key],[expected]);
      if(result!==0&&result!==1)throw new CustomerProtocolError("invalid_response");return result===1;
    },
    async invalidate(key: string): Promise<void> { await evaluate("return redis.call('DEL', KEYS[1])", [key], []); },
  });
}
