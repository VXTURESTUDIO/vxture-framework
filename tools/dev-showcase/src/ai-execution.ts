import {AI_CONFIRMATION_MODES,type AiExecutionOptions} from '@vxturestudio/ai-framework/contracts';
export const SAMPLE_UPLOAD=Object.freeze({accept:'.txt,.md,.csv,.json',count:4,bytes:262144,totalBytes:1048576});

export const SAMPLE_AI_MODES=[
 {value:'ask_always',label:'\u9010\u9879\u786e\u8ba4',description:'\u6bcf\u4e00\u9879\u6267\u884c\u52a8\u4f5c\u90fd\u5148\u7531\u4f60\u786e\u8ba4\u3002'},
 {value:'ask_high_risk',label:'\u98ce\u9669\u786e\u8ba4',description:'\u5df2\u6388\u6743\u7684\u4f4e\u98ce\u9669\u52a8\u4f5c\u76f4\u63a5\u6267\u884c\uff0c\u5176\u4f59\u9010\u9879\u786e\u8ba4\u3002'},
 {value:'autonomous',label:'\u81ea\u4e3b\u6267\u884c',description:'\u5728\u5f53\u524d\u6388\u6743\u8303\u56f4\u5185\u6267\u884c\uff0c\u4ecd\u9075\u5b88\u670d\u52a1\u7aef\u5f3a\u5236\u786e\u8ba4\u3002'},
] as const;
export const SAMPLE_AI_SKILLS=[
 {id:'action-plan',label:'\u884c\u52a8\u62c6\u89e3',description:'\u628a\u76ee\u6807\u62c6\u6210\u53ef\u6267\u884c\u7684\u4e0b\u4e00\u6b65\u3002',body:'\u5148\u786e\u8ba4\u76ee\u6807\u4e0e\u8fb9\u754c\n\u62c6\u5206\u53ef\u6267\u884c\u7684\u884c\u52a8\n\u9010\u9879\u6838\u5bf9\u4ea4\u4ed8\u7ed3\u679c'},
 {id:'summarize',label:'\u8d44\u6599\u603b\u7ed3',description:'\u6574\u7406\u8981\u70b9\u3001\u5df2\u77e5\u4fe1\u606f\u548c\u5f85\u786e\u8ba4\u95ee\u9898\u3002',body:'\u6574\u7406\u8d44\u6599\u4e2d\u7684\u4e3b\u8981\u4e8b\u5b9e\n\u5f52\u7eb3\u5173\u952e\u5224\u65ad\u4e0e\u4f9d\u636e\n\u5217\u51fa\u4ecd\u9700\u786e\u8ba4\u7684\u95ee\u9898'},
 {id:'checklist',label:'\u4ea4\u4ed8\u6838\u5bf9',description:'\u751f\u6210\u4ea4\u4ed8\u6761\u4ef6\u4e0e\u6838\u9a8c\u6e05\u5355\u3002',body:'\u6838\u5bf9\u4ea4\u4ed8\u8303\u56f4\u548c\u5b8c\u6210\u6761\u4ef6\n\u9010\u9879\u68c0\u67e5\u4ea7\u7269\u548c\u9a8c\u8bc1\u8bb0\u5f55\n\u6807\u8bb0\u7f3a\u53e3\u4e0e\u4e0b\u4e00\u6b65'},
] as const;
export function sampleOptionsAllowed(value:AiExecutionOptions):boolean{return AI_CONFIRMATION_MODES.includes(value.confirmationMode)&&value.skillIds.every(id=>SAMPLE_AI_SKILLS.some(skill=>skill.id===id));}
export function sampleSkillBody(value?:AiExecutionOptions):string{return (value?.skillIds.length?value.skillIds:['action-plan']).map(id=>SAMPLE_AI_SKILLS.find(skill=>skill.id===id)!.body).join('\n\n');}
