export interface CableColorMeta {
  key: string;
  name: string;
  hex: string;
}

export const CABLE_COLORS: Record<string, CableColorMeta> = {
  'cable-blue': { key: 'cable-blue', name: 'Azul', hex: '#2563EB' },
  'cable-yellow': { key: 'cable-yellow', name: 'Amarillo', hex: '#EAB308' },
  'cable-red': { key: 'cable-red', name: 'Rojo', hex: '#DC2626' },
  'cable-green': { key: 'cable-green', name: 'Verde', hex: '#16A34A' },
  'cable-orange': { key: 'cable-orange', name: 'Naranja', hex: '#EA580C' },
  'cable-gray': { key: 'cable-gray', name: 'Gris', hex: '#64748B' },
  'cable-black': { key: 'cable-black', name: 'Negro', hex: '#1E293B' },
  'cable-aqua': { key: 'cable-aqua', name: 'Fibra Aqua', hex: '#06B6D4' },
};

export const CABLE_COLOR_LIST: CableColorMeta[] = Object.values(CABLE_COLORS);

export const EXTERNAL_CATEGORIES: string[] = [
  'Cámara IP',
  'AP Wi-Fi',
  'Toma Pared',
  'Reloj Biométrico',
  'ISP / ONT',
  'Punto Flotante',
  'Otro',
];

export const CABLE_TYPES: string[] = [
  'Cat6A UTP',
  'Cat6 F/UTP',
  'Fibra OM4 LC-LC',
  'Fibra OS2 Monomodo',
  'DAC SFP+ 10G',
];

export function compressImageToDataUrl(
  file: File,
  maxWidth = 1280,
  quality = 0.78,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el lienzo de compresión.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function downloadSvgAsPng(
  svgEl: SVGSVGElement | null,
  filename: string,
): Promise<boolean> {
  if (!svgEl) return false;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgEl);
  const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Error al rasterizar SVG'));
      image.src = url;
    });

    const vb = svgEl.viewBox.baseVal;
    const width = (vb && vb.width ? vb.width : svgEl.clientWidth || 800) * 2;
    const height = (vb && vb.height ? vb.height : svgEl.clientHeight || 500) * 2;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } finally {
    URL.revokeObjectURL(url);
  }
}
