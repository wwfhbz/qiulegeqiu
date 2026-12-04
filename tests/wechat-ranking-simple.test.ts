import {it,expect} from 'vitest';
import {RankingCanvas,GLOBAL_LABELS} from '../wechat-game/src/RankingCanvas';
import {playTime} from '../src/online/ranking/ReferenceLayout';
import {wxFixture} from './helpers/WxFixture';
import {context} from '../wechat-game/src/CanvasAdapter';

it('2.47 游玩时长格式：秒 / 分秒 / 时分',()=>{expect(playTime(45_400)).toBe('45秒');expect(playTime(185_000)).toBe('3分05秒');expect(playTime(3_720_000)).toBe('1时02分');expect(playTime(undefined)).toBe('—');});
it('2.47 全球榜只显示排名、玩家、最高分、累计时长；没有头图、阶段和砖块；名字去掉「中国·」',()=>{
 const f=wxFixture(390,844),c=context({width:390,height:844,getContext:()=>f.wx.createCanvas().getContext('2d')} as never);
 const items=[{rank:1,display_name:'中国·阿球',nickname:'阿球',score:572775,reached_level:47,bricks_destroyed:9999,duration_ms:61_000,total_duration_ms:1_234_000,avatar_url:null}];
 const view=new RankingCanvas({board:'endless',state:'ready',items,best:items[0],offset:0,nextOffset:null},[{label:'关闭',run:()=>{}}]);
 f.texts.length=0;view.draw(c,390,80,800,0,false,true);
 expect(GLOBAL_LABELS).toEqual(['排名','玩家','最高分','累计时长']);for(const l of GLOBAL_LABELS)expect(f.texts).toContain(l);
 expect(f.texts).toContain('无尽排行榜');expect(f.texts).toContain('阿球');expect(f.texts).toContain('20分34秒');expect(f.texts).toContain('572,775');
 expect(f.texts.some(t=>t.includes('中国·'))).toBe(false);expect(f.texts.some(t=>t.includes('阶段')||t.includes('9,999')||t.includes('消除砖块'))).toBe(false);
});
