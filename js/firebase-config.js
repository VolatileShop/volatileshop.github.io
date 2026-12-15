/**
 * ============================================================================
 * VOLATILESHOP - FIREBASE YAPILANDIRMA DOSYASI
 * ============================================================================
 *
 * Aşağıdaki `firebaseConfig` nesnesini Firebase Console üzerinden alacağınız
 * kendi proje bilgilerinizle değiştirin:
 *
 * Firebase Console -> Project Settings (Proje Ayarları) -> General -> Your apps
 * -> Web App (</>) -> SDK setup and configuration -> Config
 *
 * ÖNEMLİ:
 * - `databaseURL` alanının (Realtime Database URL'iniz) eksiksiz olduğundan
 *   emin olun (örn: "https://proje-adi-default-rtdb.europe-west1.firebasedatabase.app").
 * - Bu bilgileri doldurana kadar site otomatik olarak "Önizleme (Demo) Modu"nda
 *   çalışacaktır. Bilgileri yapıştırdığınız anda gerçek Firebase veritabanı
 *   ve Firebase Authentication aktif olur.
 */

// ----------------------------------------------------------------------------
// >>> KENDİ FIREBASE CONFIG BİLGİLERİNİZİ HEMEN AŞAĞIYA YAPIŞTIRIN <<<
// ----------------------------------------------------------------------------
export const firebaseConfig = {
  apiKey: "AIzaSyDDVTn4-NwESwNEF8wL7rU1mZS1h0NKZOk",
  authDomain: "volatileshop-app.firebaseapp.com",
  databaseURL: "https://volatileshop-app-default-rtdb.firebaseio.com",
  projectId: "volatileshop-app",
  storageBucket: "volatileshop-app.firebasestorage.app",
  messagingSenderId: "987912044967",
  appId: "1:987912044967:web:fa36c6e13baa1fee2ff682"
};
// ----------------------------------------------------------------------------
// >>> YAPIŞTIRMA ALANI SONU <<<
// ----------------------------------------------------------------------------

/**
 * Kullanıcının gerçek Firebase config bilgilerini girip girmediğini kontrol eder.
 */
export function isFirebaseConfigured() {
  if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.databaseURL) {
    return false;
  }
  const hasPlaceholder =
    firebaseConfig.apiKey.includes("BURAYA_") ||
    firebaseConfig.apiKey.includes("YOUR_") ||
    firebaseConfig.databaseURL.includes("BURAYA_") ||
    firebaseConfig.projectId.includes("BURAYA_");

  return !hasPlaceholder;
}
