const assets = import.meta.glob<string>('./built/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
});

export function iconMarkup(name: string, size: number) {
  return assets[`./built/${name}.svg`]
    .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
    .replace('width="24" height="24"', `width="${size}" height="${size}"`);
}
