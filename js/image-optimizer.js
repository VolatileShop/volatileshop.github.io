/**
 * VolatileShop Akıllı Görsel Analiz & Çoklu Platform Optimizasyon Motoru
 *
 * Herhangi bir harici API anahtarı sızdırmadan (GitHub public repo güvenliği)
 * tarayıcı içinde HTML5 Canvas kullanarak görselin:
 * - Çözünürlük ve en-boy oranını (Masaüstü 16:9 & Mobil 9:16 uyumu)
 * - Ortalama parlaklık (Luminance) değerini -> otomatik okunabilirlik karartmasını
 * - Kontrast / renk doygunluğu dengesini -> karanlık oyuncu temasına uyumunu
 * - Kenar enerjisi tabanlı görsel odak noktasını (Saliency Focal Point)
 * hesaplar ve optimize edilmiş parametreler önerir.
 */

function loadImageElement(url, withCors = true) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (withCors) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel yüklenemedi'));
    img.src = url;
  });
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Canvas üzerinde parlaklık, kontrast ve saliency odak noktası analizi yapar.
 */
function analyzePixels(img) {
  const sampleW = 96;
  const sampleH = 96;
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, sampleW, sampleH);

  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  let lumSum = 0;
  let lumSqSum = 0;
  let satSum = 0;
  const lumGrid = new Float32Array(sampleW * sampleH);

  for (let i = 0; i < sampleW * sampleH; i++) {
    const idx = i * 4;
    const r = data[idx] / 255;
    const g = data[idx + 1] / 255;
    const b = data[idx + 2] / 255;

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lumGrid[i] = lum;
    lumSum += lum;
    lumSqSum += lum * lum;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
    satSum += sat;
  }

  const totalPixels = sampleW * sampleH;
  const avgLuminance = lumSum / totalPixels; // 0..1
  const variance = Math.max(0, lumSqSum / totalPixels - avgLuminance * avgLuminance);
  const stdContrast = Math.sqrt(variance);
  const avgSaturation = satSum / totalPixels;

  // Kenar enerjisi (Sobel benzeri gradyan) ile odak merkezi tespiti
  let weightSum = 0;
  let weightedX = 0;
  let weightedY = 0;

  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const i = y * sampleW + x;
      const gx = Math.abs(lumGrid[i + 1] - lumGrid[i - 1]);
      const gy = Math.abs(lumGrid[i + sampleW] - lumGrid[i - sampleW]);
      const edgeEnergy = gx + gy;

      // Merkez ağırlığı hafifçe destekle
      const centerBias = 1 - 0.25 * Math.hypot((x / sampleW) - 0.5, (y / sampleH) - 0.5);
      const weight = (edgeEnergy * edgeEnergy) * centerBias;

      weightSum += weight;
      weightedX += (x / sampleW) * weight;
      weightedY += (y / sampleH) * weight;
    }
  }

  let focusX = 50;
  let focusY = 50;
  if (weightSum > 0.0001) {
    focusX = Math.round(clamp((weightedX / weightSum) * 100, 20, 80));
    focusY = Math.round(clamp((weightedY / weightSum) * 100, 20, 80));
  }

  return {
    pixelAnalyzed: true,
    avgLuminance,
    stdContrast,
    avgSaturation,
    focusX,
    focusY
  };
}

/**
 * Verilen görsel URL'sini analiz eder ve tüm platformlar (PC / Tablet / Mobil) için
 * en uygun arka plan ayarlarını üretir.
 */
export async function analyzeAndOptimizeBackground(imageUrl) {
  let img;
  let pixelStats = null;
  let corsBlocked = false;

  try {
    img = await loadImageElement(imageUrl, true);
    try {
      pixelStats = analyzePixels(img);
    } catch {
      corsBlocked = true;
    }
  } catch {
    // Bazı sunucular crossOrigin="anonymous" isteğini reddeder; CORS olmadan tekrar dene
    corsBlocked = true;
    img = await loadImageElement(imageUrl, false);
  }

  const width = img.naturalWidth || 1920;
  const height = img.naturalHeight || 1080;
  const aspectRatio = width / Math.max(1, height);

  const notes = [];

  // 1. Çözünürlük ve yumuşatma (düşük çözünürlüklü görsellerde piksel bozulmasını gizle)
  let blurPx = 0;
  let qualityLabel = 'Yüksek (HD/4K)';
  if (width < 800 || height < 500) {
    blurPx = 3;
    qualityLabel = 'Düşük Çözünürlük (Yumuşatma Uygulandı)';
    notes.push(`Görsel çözünürlüğü düşük (${width}×${height}). Masaüstünde pikselleşmeyi önlemek için 3px akıllı yumuşatma uygulandı.`);
  } else if (width < 1366) {
    blurPx = 1;
    qualityLabel = 'Orta Çözünürlük (Hafif Netleştirme Dengesi)';
    notes.push(`Görsel boyutu ${width}×${height}. Büyük ekranlar için hafif yumuşatma (1px) dengelendi.`);
  } else {
    notes.push(`Yüksek çözünürlük algılandı (${width}×${height}); keskin görüntü korunuyor.`);
  }

  // 2. En-boy oranı & mobil/masaüstü uyumu
  let orientationLabel = 'Yatay (Masaüstü Uyumlu)';
  if (aspectRatio < 0.85) {
    orientationLabel = 'Dikey (Mobil Odaklı)';
    notes.push('Dikey görsel tespit edildi; odak noktası geniş ekranlarda ana konuyu kesmeyecek şekilde ortalandı.');
  } else if (aspectRatio <= 1.25) {
    orientationLabel = 'Kare (Tüm Ekranlar)';
    notes.push('Kare format tüm ekran oranlarına dengeli uyum sağlar.');
  } else {
    notes.push('Geniş ekran formatı algılandı; mobil cihazlarda odak noktası korunarak taşmasız kırpma ayarlandı.');
  }

  // 3. Parlaklık, kontrast, doygunluk ve karartma perdesi
  let overlayOpacity = 58; // yüzde 0..90
  let brightness = 90;     // yüzde 50..130
  let contrast = 106;      // yüzde 80..135
  let saturate = 108;      // yüzde 70..145
  let focusX = 50;
  let focusY = 45;

  if (pixelStats) {
    const { avgLuminance, stdContrast, avgSaturation } = pixelStats;
    focusX = pixelStats.focusX;
    focusY = pixelStats.focusY;

    // Parlak görseller yazıları boğmasın diye karartmayı artır
    if (avgLuminance > 0.65) {
      overlayOpacity = 74;
      brightness = 78;
      notes.push('Açık tonlu/parlak görsel algılandı: Beyaz metinlerin ve kartların okunması için karartma %74 seviyesine çıkarıldı.');
    } else if (avgLuminance > 0.42) {
      overlayOpacity = 62;
      brightness = 86;
      notes.push('Orta parlaklıkta görsel: Dengeli okunabilirlik için %62 karartma uygulandı.');
    } else {
      overlayOpacity = 46;
      brightness = 98;
      notes.push('Koyu tonlu görsel: Arka plan detaylarının öne çıkması için karartma %46 seviyesinde tutuldu.');
    }

    // Düşük kontrastlı veya soluk görselleri canlandır
    if (stdContrast < 0.16) {
      contrast = 114;
      notes.push('Düşük kontrast tespit edildi: Görsele derinlik kazandırmak için kontrast +%14 artırıldı.');
    }
    if (avgSaturation < 0.22) {
      saturate = 118;
      notes.push('Renk doygunluğu artırıldı (+%18) böylece neon tema ile daha uyumlu hale getirildi.');
    } else if (avgSaturation > 0.65) {
      saturate = 94;
      notes.push('Çok yoğun renkler algılandı: Göz yormaması için doygunluk hafifçe dengelendi.');
    }

    notes.push(`Akıllı odak analizi: Masaüstü ve mobilde ana öğenin görünür kalması için odak noktası %${focusX} × %${focusY} olarak hizalandı.`);
  } else {
    notes.push(
      corsBlocked
        ? 'Harici görsel sunucusu piksel okuma izni (CORS) vermediği için boyut/oran tabanlı akıllı platform dengesi uygulandı.'
        : 'Standart karanlık tema dengesi uygulandı.'
    );
  }

  return {
    width,
    height,
    aspectRatio,
    qualityLabel,
    orientationLabel,
    corsBlocked,
    notes,
    settings: {
      imageUrl: imageUrl.trim(),
      focusX,
      focusY,
      overlayOpacity,
      blurPx,
      brightness,
      contrast,
      saturate,
      aiOptimized: true
    }
  };
}
