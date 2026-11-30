import type {Language} from './i18n';
import type {Article} from './article-model';
export function articleContent(article:Article,language:Language){const selected=article.content[language];return {content:selected||article.content.id,language:selected?language:'id',fallback:!selected}}
export function articleBlocks(body:string){return body.replace(/\r\n/g,'\n').split(/\n\s*\n/).filter(Boolean).map(text=>text.startsWith('## ')?{kind:'heading' as const,text:text.slice(3)}:text.split('\n').every(line=>line.startsWith('- '))?{kind:'list' as const,items:text.split('\n').map(line=>line.slice(2))}:{kind:'paragraph' as const,text})}
