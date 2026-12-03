import { RULES_VERSION,REWARD_FEATURE,SKIP_FEATURE,SUPPLY_FEATURE,assertTrajectorySupport,assertChallengeSupport,assertChallengeProtocol,assertTripleRuleSupport,assertBrickPowerSupport, type ChallengeEvent } from '../../shared/Challenge';
import type { Game } from '../Game';
import type { ApiTransport } from '../../shared/ApiTransport';
interface Run { rewards?:boolean; skip?:boolean; generation:number; id:Promise<string>; sequence:number; acknowledged:number; pending?:ChallengeEvent[]; key:string; pumping?:Promise<void>; error?:string;fatal?:boolean;retryAt?:number;blocked?:string; submitting?:Promise<{verificationStatus:string}> }
/** Sequential idempotent batches; networking is never awaited by game physics or controls. */
export class ChallengeSync {
  private run?:Run; private lastPump=0;
  get canRetry(){return !!this.run&&!this.run.fatal;}
  /** This run's idempotency key (2.39: reused if the run later goes to the offline upload queue). */
  get key(){return this.run&&this.run.generation===this.game.journal.generation?this.run.key:undefined;}
  get failureReason(){return this.run?.error;}
  /** The server for this run verifies rewarded revives/boosts, so offering them cannot cost the player their ranking. */
  /** The server for this run verifies rewarded level skips. */
  get skipSupported(){return !!this.run&&this.run.generation===this.game.journal.generation&&!this.run.fatal&&this.run.skip===true;}
  get rewardsSupported(){return !!this.run&&this.run.generation===this.game.journal.generation&&!this.run.fatal&&this.run.rewards===true;}
  /** Server features from the latest health check (a run's own check, or probe() before the first launch). */
  private features?:readonly unknown[];
  /** The server verifies the endless start supply and line rescue (known before the run's first event via probe()). */
  get supplySupported(){if(this.run&&this.run.generation===this.game.journal.generation&&this.run.fatal)return false;return !!this.features?.includes(SUPPLY_FEATURE);}
  /** A health check has told us the server's features. */
  get featuresKnown(){return !!this.features;}
  /** Read the server's features once, so offers made before the first launch know what the server can verify. */
  async probe(){try{const health=await this.request<{challengeFeatures?:unknown}>('/health');if(Array.isArray(health.challengeFeatures))this.features=health.challengeFeatures;}catch{/* Unknown: the offer stays hidden online. */}}
  /** This run has a live server challenge (not failed): only then is the submit card worth popping up. */
  get connected(){return !!this.run&&this.run.generation===this.game.journal.generation&&!this.run.fatal&&!this.game.journal.truncated;}
  onProgress?: (uploaded:number,total:number)=>void;
  /** A stalled transport must release the UI; retries reuse the same batch/key. */
  private async request<T>(path:string,body?:unknown):Promise<T>{
    let timer:ReturnType<typeof setTimeout>|undefined;const configured=this.api.requestTimeoutMs?.(path),timeout=typeof configured==='number'&&Number.isFinite(configured)&&configured>0?configured:10000;
    try{return await Promise.race([this.api.request<T>(path,body),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('请求超时，挑战记录已保留，请重试提交')),timeout);})]);}
    finally{if(timer!==undefined)clearTimeout(timer);}
  }
  constructor(private api:ApiTransport,private game:Game,private clock:()=>number=()=>performance.now(),private clientId:()=>string=()=>crypto.randomUUID()){}
  /** WeChat waits here BEFORE the first launch, so network latency cannot shrink the server's challenge clock. */
  async prepare(){
    if(this.game.practice||this.game.journal.events.length||this.game.state!=='ready'||this.game.readyReason!=='initial')throw new Error('只能在首发前建立联网挑战');
    const run=this.ensureRun(),id=await run.id;
    if(this.run!==run||this.game.journal.generation!==run.generation)throw new Error('挑战已重新开始');
    if(!id||run.fatal)throw new Error(run.error||'未建立联网挑战');
  }
  private ensureRun():Run {const journal=this.game.journal;
    if(!this.run||this.run.generation!==journal.generation){
      const seed=journal.seed,unranked=journal.unranked,rulesVersion=this.game.rulesVersion,run:Run={generation:journal.generation,id:Promise.resolve(''),sequence:0,acknowledged:0,key:this.clientId()};
      run.id=this.request<Parameters<typeof assertChallengeSupport>[0]&Parameters<typeof assertChallengeProtocol>[0]&Parameters<typeof assertTripleRuleSupport>[0]>('/health').then(health=>{if(Array.isArray((health as {challengeFeatures?:unknown}).challengeFeatures))this.features=(health as {challengeFeatures:unknown[]}).challengeFeatures;run.rewards=Array.isArray((health as {challengeFeatures?:unknown}).challengeFeatures)&&((health as {challengeFeatures:unknown[]}).challengeFeatures).includes(REWARD_FEATURE);run.skip=Array.isArray((health as {challengeFeatures?:unknown}).challengeFeatures)&&((health as {challengeFeatures:unknown[]}).challengeFeatures).includes(SKIP_FEATURE);assertChallengeSupport(health);assertChallengeProtocol(health);assertTripleRuleSupport(health);assertBrickPowerSupport(health);if(this.game.physics.trajectoryVersion===1)assertTrajectorySupport(health);if(rulesVersion!==RULES_VERSION&&!(health as {supportedRulesVersions?:string[]}).supportedRulesVersions?.includes(rulesVersion))throw Error('排行榜服务尚未支持无尽模式，本局仍可单机游玩');if(this.run!==run||journal.generation!==run.generation)throw Error('挑战已重新开始');return this.request<{id:string;rulesVersion:string;challengeProtocolVersion?:number;challengeFeatures?:unknown}>('/challenges',{rulesVersion,unranked,seed});}).then(r=>{if(r.rulesVersion!==rulesVersion||typeof r.id!=='string'||!r.id)throw Error('挑战接口返回的规则版本或标识无效，本次不能登记成绩');assertChallengeProtocol(r);assertTripleRuleSupport(r);assertBrickPowerSupport(r);if(this.game.physics.trajectoryVersion===1)assertTrajectorySupport(r);return r.id;}).catch(error=>{run.error=String(error.message);run.fatal=true;return '';});this.run=run;
    }
    return this.run!;
  }
  observe(){const journal=this.game.journal;if(!journal.events.length||this.game.practice)return;
    const run=this.ensureRun();
    if(run.fatal||run.blocked||this.clock()<(run.retryAt??0))return;
    if(this.clock()-this.lastPump>1500||journal.events.length-run.acknowledged>=128){this.lastPump=this.clock();void this.flush().catch(()=>{});}
  }
  async flush(manual=false){const run=this.run;if(!run)throw new Error('本次未建立联网挑战，仍可直接重新挑战');if(run.fatal)throw new Error(run.error||'本轮会话已失效，请重新开始');if(run.pumping)return run.pumping;if(run.blocked&&!manual)throw new Error(run.blocked);if(manual)run.blocked=undefined;
    run.pumping=(async()=>{const started=this.clock();const cid=await run.id;if(!cid)throw new Error(run.error||'本次挑战未连接服务器，无法登记');
      while(this.run===run&&this.game.journal.generation===run.generation&&run.acknowledged<this.game.journal.events.length){
        if(this.clock()-started>=20000)throw new Error('记录上传尚未完成，已保留进度，请再次提交继续上传');
        this.onProgress?.(run.acknowledged,this.game.journal.events.length);
        run.pending??=this.game.journal.events.slice(run.acknowledged,run.acknowledged+256);
        await this.request(`/challenges/${cid}/events`,{sequence:run.sequence,events:run.pending});
        run.acknowledged+=run.pending.length;run.sequence++;run.pending=undefined;run.error=undefined;run.retryAt=undefined;this.onProgress?.(run.acknowledged,this.game.journal.events.length);
      }
    })().catch(error=>{
      const status=(error as {status?:number}).status;
      if(status!==undefined&&[400,413,422].includes(status)){run.blocked=`挑战日志未被接受：${error.message}；请核对前后端日志协议，修复后可重试原记录`;run.error=run.blocked;}
      else if(status!==undefined&&[401,403,404,409,410].includes(status)){run.fatal=true;run.error='本轮挑战或身份不可用，请重新开始：'+error.message;}
      else{run.error=error.message;run.retryAt=this.clock()+1500;}throw new Error(run.error);
    }).finally(()=>{run.pumping=undefined;});return run.pumping;
  }
  async submit():Promise<{verificationStatus:string}>{
    const run=this.run,generation=this.game.journal.generation;
    if(!run||run.generation!==generation)throw new Error('本次未建立联网挑战，仍可直接重新挑战');
    if(this.game.state!=='gameOver'&&this.game.state!=='victory')throw new Error('本次挑战尚未结束');
    if(this.game.journal.truncated)throw new Error('记录数量超限，本次仅保留本机成绩');
    if(run.submitting)return run.submitting;
    const submission=(async()=>{await this.flush(true);if(this.run!==run||run.generation!==this.game.journal.generation)throw new Error('挑战已重新开始');const id=await run.id;
      const result=await this.request<{verificationStatus:string}>(`/challenges/${id}/submit`,{idempotencyKey:run.key,summary:this.game.journal.summary(this.game.score.total,this.game.reachedLevel,this.game.state==='victory')});
      if(!['verified','quarantined'].includes(result.verificationStatus))throw new Error('成绩验证接口响应无效，挑战记录已保留，请重试');return result;
    })().finally(()=>{run.submitting=undefined;});run.submitting=submission;return submission;
  }
}
