export function assetUrl(path) {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}

export function characterThumbnail(path) {
  return assetUrl(`/assets/thumbs/${path.match(/\d{14}/)?.[0]}.webp`)
}

export function filmThumbnail(path) {
  return assetUrl(`/assets/film/${path.match(/\d{14}/)?.[0]}.webp`)
}

export function posterThumbnail(path) {
  return assetUrl(`/assets/poster/${path.match(/\d{14}/)?.[0]}.webp`)
}

const characterWidths = {
  '20241216171035': 1920, '20241217105253': 1267, '20241213110051': 640,
  '20241217111154': 1080, '20241213110001': 1080, '20241213110057': 640,
  '20241213110037': 640,
}

export function characterSrcset(path) {
  const id = path.match(/\d{14}/)?.[0]
  return `${assetUrl(`/assets/medium/${id}.webp`)} 480w, ${assetUrl(path)} ${characterWidths[id]}w`
}
