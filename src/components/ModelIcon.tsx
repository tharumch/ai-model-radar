import { Box } from 'lucide-react';
import type { ModelEntry } from '../types';

const icons: Record<string, string> = {
  Anthropic: 'claude-color',
  OpenAI: 'openai',
  'Google DeepMind': 'gemini-color',
  MiniMax: 'minimax-color',
  'Moonshot AI': 'kimi',
  Meta: 'meta-color',
  'Alibaba (Qwen)': 'qwen-color',
  'Zhipu AI (Z.ai)': 'zhipu-color',
  DeepSeek: 'deepseek-color',
  StepFun: 'stepfun-color',
  Amazon: 'aws',
  xAI: 'grok',
  Tencent: 'hunyuan-color',
  Baidu: 'baidu-color',
  Xiaomi: 'xiaomimimo',
  'Mistral AI': 'mistral-color',
  Upstage: 'upstage-color',
};

export function ModelIcon({ model }: { model: ModelEntry }) {
  const icon = icons[model.provider];
  if (!icon) return <Box size={20} aria-hidden="true" />;
  return (
    <img className={icon.endsWith('-color') ? 'model-icon' : 'model-icon mono-logo'}
      src={`./brands/${icon}.svg`} width="20" height="20" alt="" />
  );
}
