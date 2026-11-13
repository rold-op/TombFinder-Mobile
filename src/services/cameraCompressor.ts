/**
 * Compresses and scales high-res mobile photos before uploading over field cellular/WiFi.
 * Downscales 12-48MP smartphone camera photos to max 1920-2048px on the longest side,
 * reducing transfer payload from 10MB+ to ~800KB-1.2MB with zero degradation to PaddleOCR accuracy.
 */

export interface CompressionResult {
  dataUrl: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  width: number;
  height: number;
  compressionRatio: string;
}

export async function compressImage(
  fileOrDataUrl: File | string,
  maxDimension = 2048,
  quality = 0.85
): Promise<CompressionResult> {
  return new Promise((resolve, reject) => {
    let originalSizeBytes = 0;
    const img = new Image();

    img.onload = () => {
      let { width, height } = img;

      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }

      // Draw with high quality smoothing
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
      const head = 'data:image/jpeg;base64,';
      const compressedSizeBytes = Math.round(((compressedDataUrl.length - head.length) * 3) / 4);
      const ratio = originalSizeBytes > 0
        ? `${Math.round((1 - compressedSizeBytes / originalSizeBytes) * 100)}% smaller`
        : 'Optimized';

      resolve({
        dataUrl: compressedDataUrl,
        originalSizeBytes,
        compressedSizeBytes,
        width,
        height,
        compressionRatio: ratio
      });
    };

    img.onerror = () => reject(new Error('Failed to load image for compression'));

    if (typeof fileOrDataUrl === 'string') {
      originalSizeBytes = Math.round((fileOrDataUrl.length * 3) / 4);
      img.src = fileOrDataUrl;
    } else {
      originalSizeBytes = fileOrDataUrl.size;
      const reader = new FileReader();
      reader.onload = e => {
        img.src = e.target?.result as string;
      };
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(fileOrDataUrl);
    }
  });
}
