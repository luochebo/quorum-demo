export const hour = 3600000;
export const accounts = [
  '0x71C80D4B15B7622e4798E6adcB47533648a53E24',
  '0xA4e37f331bD6419264d5E1F7220981Ab350F9c27',
  '0x3B27ac060C8b109e4564AC76da44cF799e262B19'
];

export function seed(){
  const now=Date.now();
  const rows=[
    ['0x82D1…4B9a','设立社区开发者资助计划','为开源工具、开发教程和基础设施项目提供小额资助。','首轮计划支持 10 个项目。申请人需提交公开仓库和里程碑，每月公布项目进展，由社区评审后分阶段发放资助。',78,[864,216,120]],
    ['0x3F96…7E2d','将提案投票周期从 7 天缩短至 5 天','缩短常规提案的决策时间，重大治理事项仍保留 7 天。','适用于产品优化、内容和活动类提案。修改治理规则、合约升级与金库支出继续执行原有周期。新规则仅对通过后创建的提案生效。',42,[431,263,76]],
    ['0x0F34…9C11','新增 Base 网络支持','在 Base 上部署治理合约，降低社区成员参与投票的成本。','首期先开放独立的试点空间，收集交易费用、确认时间和用户反馈。试点提案的票数单独统计。',9,[517,58,25]],
    ['0xCE63…012A','发起第四季度社区黑客松','围绕链上协作与公共产品，举办为期两周的线上黑客松。','面向独立开发者和小型团队开放报名。参赛作品需要开源并提供可运行的演示，评审结果对社区公开。',114,[328,52,20]],
    ['0x07BD…1C2b','更新社区贡献者积分规则','把文档翻译、代码审查和问题复现纳入贡献记录。','每月公示贡献清单并开放七天异议期，积分仅用于展示贡献记录。',-23,[554,123,41]],
    ['0x9d27…86e4','提高创建提案的最低门槛','要求提案发起人在社区内至少有一次有效贡献记录。','希望通过贡献门槛减少重复提案。未达门槛的成员仍可参与讨论与投票。',-76,[201,451,38]],
    ['0x90C3…8F63','建立中文文档协作小组','招募志愿者维护中文版入门指南与开发文档。','按章节认领，每次更新由另一位成员复核，优先补充本地环境搭建与合约交互示例。',-135,[340,34,26]],
    ['0xFA18…12AC','每月公开社区金库报告','通过月度报告公开预算执行情况和待审批事项。','每月第一个工作周发布报告，展示各项支出的用途、金额与审批记录。',-210,[900,75,25]]
  ];
  return {account:null,saved:[],proposals:rows.map(([author,title,summary,body,hours,base],i)=>({
    id:rows.length-i,author,title,body:summary+'\n\n'+body,end:now+hours*hour,base,votes:{}
  }))};
}

export function tally(p){
  const counts=p.base.slice();
  Object.values(p.votes).forEach(v=>counts[v]++);
  const total=counts.reduce((a,b)=>a+b,0);
  const raw=counts.map(c=>total?100*c/total:0);
  const pct=raw.map(Math.floor);
  const order=[0,1,2].sort((a,b)=>(raw[b]-pct[b])-(raw[a]-pct[a]));
  if(total) order.slice(0,100-pct.reduce((a,b)=>a+b,0)).forEach(i=>pct[i]++);
  return {total,counts,pct};
}

const address = /^0x[a-f\d]{40}$/i;
const author = /^0x(?:[a-f\d]{40}|[a-f\d]{4}…[a-f\d]{4})$/i;
const isChoice = n => Number.isInteger(n) && n >= 0 && n <= 2;

// 快照可能来自旧版或已损坏。所有可能进入模板的编号、地址和票数都要校验。
function validProposal(p) {
  return p && Number.isSafeInteger(p.id) && p.id > 0 &&
    typeof p.author === 'string' && author.test(p.author) &&
    typeof p.title === 'string' && typeof p.body === 'string' &&
    Number.isSafeInteger(p.end) && Math.abs(p.end) <= 8.64e15 &&
    Array.isArray(p.base) && p.base.length === 3 &&
    p.base.every(n => Number.isSafeInteger(n) && n >= 0) &&
    p.votes && typeof p.votes === 'object' && !Array.isArray(p.votes) &&
    Object.entries(p.votes).every(([voter, value]) => address.test(voter) && isChoice(value));
}

export function restore(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { return seed(); }
  const rows = data?.proposals;
  if (!Array.isArray(rows) || !rows.length || !rows.every(validProposal) ||
      !rows.every((p,i) => !i || rows[i-1].id > p.id)) return seed();
  const ids = new Set(rows.map(p => p.id));
  const saved = Array.isArray(data.saved) ? data.saved.filter(id => ids.has(id)) : [];
  // 真实钱包必须重新通过扩展确认身份。
  const account = accounts.includes(data.account) ? data.account : null;
  return { proposals: rows, saved, account, useMetaMask: !account && data.useMetaMask === true };
}

export function castVote(proposal, account, choice, now = Date.now()) {
  if (!address.test(account) || !isChoice(choice) || now >= proposal.end ||
      Object.hasOwn(proposal.votes, account)) return false;
  proposal.votes[account] = choice;
  return true;
}
