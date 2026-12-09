/** Prefer white on medium/dark accents, retaining readable primary button fills. */
export function primaryAppearance(channels) {
  const luminance = values => values.reduce((sum, channel, index) => {
    const value = channel / 255;
    const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
  const foreground = luminance(channels) < 0.3 ? '#ffffff' : '#000000';
  let fill = [...channels];
  if (foreground === '#ffffff' && 1.05 / (luminance(fill) + 0.05) < 4.5) {
    let low = 0, high = 1;
    for (let i = 0; i < 16; i++) {
      const factor = (low + high) / 2;
      const candidate = channels.map(channel => Math.floor(channel * factor));
      if (1.05 / (luminance(candidate) + 0.05) >= 4.5) low = factor;
      else high = factor;
    }
    fill = channels.map(channel => Math.floor(channel * low));
  }
  return { foreground, background: `rgb(${fill.join(', ')})`, channels: fill };
}
