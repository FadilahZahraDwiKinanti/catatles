import * as Notifications from 'expo-notifications';
import { Alert, Platform } from 'react-native';

import type { JadwalRow } from '@/lib/db';
import { fmt } from '@/lib/tanggal';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const MENIT_SEBELUM = 30;

// izin diminta dengan penjelasan dulu (mitigasi di laporan)
async function pastikanIzin(): Promise<boolean> {
  const sekarang = await Notifications.getPermissionsAsync();
  if (sekarang.granted) return true;
  if (!sekarang.canAskAgain) return false;

  const setuju = await new Promise<boolean>((selesai) => {
    Alert.alert(
      'Aktifkan pengingat?',
      `CatatLes akan mengingatkan ${MENIT_SEBELUM} menit sebelum les dimulai. Notifikasi ini dibuat di HP kamu, tanpa internet.`,
      [
        { text: 'Nanti', style: 'cancel', onPress: () => selesai(false) },
        { text: 'Izinkan', onPress: () => selesai(true) },
      ]
    );
  });
  if (!setuju) return false;

  const hasil = await Notifications.requestPermissionsAsync();
  return hasil.granted;
}

// hari di aplikasi: 1 = Senin ... 7 = Minggu. Di Expo: 1 = Minggu ... 7 = Sabtu.
function waktuPengingat(hari: number, jam: string) {
  const [h, m] = jam.split(':').map(Number);
  let total = h * 60 + m - MENIT_SEBELUM;
  let hr = hari;
  if (total < 0) {
    total += 24 * 60;
    hr = hr === 1 ? 7 : hr - 1; // mundur ke hari sebelumnya
  }
  const weekday = hr === 7 ? 1 : hr + 1;
  return { weekday, hour: Math.floor(total / 60), minute: total % 60 };
}

export async function aturPengingat(rows: JadwalRow[]): Promise<boolean> {
  try {
    if (!(await pastikanIzin())) return false;

    // channel bersifat opsional: bila gagal (bug di Expo Go), pakai channel bawaan
    let channelId: string | undefined;
    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync('pengingat', {
          name: 'Pengingat les',
          importance: Notifications.AndroidImportance.HIGH,
        });
        channelId = 'pengingat';
      } catch (e) {
        console.log('Channel notifikasi dilewati:', e);
      }
    }

    await Notifications.cancelAllScheduledNotificationsAsync();
    const hariIniStr = fmt(new Date());
    for (const r of rows) {
      const jam = r.jam_mulai.slice(0, 5);
      const content = {
        title: 'Pengingat les',
        body: `${r.students?.nama ?? 'Murid'} (${r.students?.mapel ?? ''}) mulai pukul ${jam}`,
      };

      if (r.berulang === false && r.tanggal_mulai) {
        // sekali saja: pengingat satu kali pada tanggalnya
        const [y, m, d] = r.tanggal_mulai.split('-').map(Number);
        const [h, mn] = jam.split(':').map(Number);
        const waktu = new Date(y, m - 1, d, h, mn - MENIT_SEBELUM);
        if (waktu.getTime() <= Date.now()) continue;
        await Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: waktu,
            ...(channelId ? { channelId } : {}),
          },
        });
        continue;
      }

      if (r.tanggal_selesai && r.tanggal_selesai < hariIniStr) continue; // sudah berakhir

      const { weekday, hour, minute } = waktuPengingat(r.hari, jam);
      await Notifications.scheduleNotificationAsync({
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour,
          minute,
          ...(channelId ? { channelId } : {}),
        },
      });
    }
    const n = (await Notifications.getAllScheduledNotificationsAsync()).length;
    console.log('Pengingat terjadwal:', n);
    return true;
  } catch (e) {
    console.log('Gagal mengatur pengingat:', e);
    return false;
  }
}

export async function hapusPengingat() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {}
}