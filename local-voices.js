// Only these keys can be resolved to reference files by the local worker.
export const localVoices = [
  ['Architect', 'Men', 'Indian · Conversational'],
  ['Pioneer', 'Men', 'British · Reflective'],
  ['Engineer', 'Men', 'Canadian · Lively'],
  ['Professor', 'Men', 'International · Gentle'],
  ['Visionary', 'Women', 'American · Warm'],
  ['Logician', 'Men', 'American · Deliberate'],
].map(([voice, group, style]) => ({
  voice,
  group,
  style,
  name: voice === 'Architect' ? 'Architect C' : voice,
  local: true,
}))

export function localPath(voice) {
  return '/__narrators/' + voice
}
