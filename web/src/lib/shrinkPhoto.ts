export const MAX_PHOTO_MB = 10

// 글자를 읽을 수 있을 만큼만 남긴다.
const MAX_SIDE = 1600

// 사진을 작게 다시 그려서 돌려준다. 다시 그리면 사진 파일에 들어 있던 찍은 장소와 시각도 사라진다.
export async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)

  const context = canvas.getContext('2d')!
  context.fillStyle = '#ffffff' // 투명한 부분이 까맣게 나오지 않게
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('사진을 줄이지 못했어요'))), 'image/jpeg', 0.8)
  })
}
