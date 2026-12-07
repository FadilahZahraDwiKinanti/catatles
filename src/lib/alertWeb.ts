// Di web, Alert.alert dari react-native-web tidak melakukan apa-apa (dialog tidak muncul, tombol
// tidak dipanggil). Di sini Alert.alert diganti dengan dialog bawaan browser supaya konfirmasi
// seperti "Keluar?" atau "Hapus pertemuan?" tetap jalan. Di Android/iOS tidak ada yang berubah.
import { Alert, Platform, type AlertButton } from 'react-native';

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (judul: string, pesan?: string, tombol?: AlertButton[]) => {
    const teks = pesan ? `${judul}\n\n${pesan}` : judul;
    if (!tombol || tombol.length < 2) {
      window.alert(teks);
      tombol?.[0]?.onPress?.();
      return;
    }
    const batal = tombol.find((b) => b.style === 'cancel') ?? tombol[0];
    const lanjut = [...tombol].reverse().find((b) => b !== batal) ?? tombol[tombol.length - 1];
    if (window.confirm(teks)) lanjut.onPress?.();
    else batal.onPress?.();
  };
}
